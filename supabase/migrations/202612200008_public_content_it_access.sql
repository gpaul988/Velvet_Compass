create or replace function public.can_manage_hotel_public_content(target_hotel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_general_manager(target_hotel_id)
    or exists (
      select 1
      from public.hotel_members hm
      where hm.hotel_id = target_hotel_id
        and hm.user_id = (select auth.uid())
        and hm.active
        and hm.department = 'information_technology'
    );
$$;

revoke all on function public.can_manage_hotel_public_content(uuid) from public, anon;
grant execute on function public.can_manage_hotel_public_content(uuid) to authenticated;

create or replace function public.can_manage_hotel_dining(
  target_hotel_id uuid,
  target_subsection text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_manage_hotel_public_content(target_hotel_id);
$$;

create or replace function public.can_manage_hotel_spa(
  target_hotel_id uuid,
  target_subsection text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_manage_hotel_public_content(target_hotel_id);
$$;

drop policy if exists "Dining editors can read their hotel profile" on public.hotel_dining_profiles;
drop policy if exists "Dining editors can create their hotel profile" on public.hotel_dining_profiles;
drop policy if exists "Dining editors can update their hotel profile" on public.hotel_dining_profiles;
create policy "Public content editors read dining profile"
  on public.hotel_dining_profiles for select to authenticated
  using (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors create dining profile"
  on public.hotel_dining_profiles for insert to authenticated
  with check (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors update dining profile"
  on public.hotel_dining_profiles for update to authenticated
  using (public.can_manage_hotel_public_content(hotel_id))
  with check (public.can_manage_hotel_public_content(hotel_id));

create or replace function public.validate_hotel_dining_publication()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  restaurant_editor boolean;
  bar_editor boolean;
  unique_image_count integer;
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();

  restaurant_editor := public.can_manage_hotel_public_content(new.hotel_id);
  bar_editor := restaurant_editor;

  if not restaurant_editor or not bar_editor then
    raise exception 'Only the General Manager or hotel IT staff can change dining content';
  end if;

  if new.active then
    if length(trim(new.restaurant_name)) = 0 or length(trim(new.bar_name)) = 0 then
      raise exception 'Add a name for both the restaurant and bar before publishing';
    end if;
    if length(trim(new.restaurant_description)) < 80
      or length(trim(new.bar_description)) < 80
      or length(new.restaurant_description) > 3000
      or length(new.bar_description) > 3000 then
      raise exception 'Restaurant and bar descriptions must each contain at least 80 characters';
    end if;

    if cardinality(new.restaurant_hours) = 0
      or cardinality(new.bar_hours) = 0
      or cardinality(new.bar_highlights) = 0
      or length(trim(new.restaurant_dress_code)) = 0
      or length(trim(new.restaurant_terrace)) = 0 then
      raise exception 'Complete restaurant and bar details before publishing';
    end if;
    if exists (
      select 1
      from unnest(new.restaurant_hours || new.bar_hours || new.bar_highlights) as entries(entry)
      where length(trim(entry)) = 0 or length(entry) > 250
    ) then
      raise exception 'Remove blank or overly long hours and highlights before publishing';
    end if;

    select count(distinct image_path)
      into unique_image_count
      from unnest(new.image_paths) as images(image_path);
    if unique_image_count < 3 or cardinality(new.image_paths) > 30 then
      raise exception 'Add between three and thirty unique dining images before publishing';
    end if;
    if exists (
      select 1
      from unnest(new.image_paths) as images(image_path)
      where image_path is null
        or char_length(btrim(image_path)) = 0
        or char_length(btrim(image_path)) > 2048
        or not (
          image_path ~ '^https?://[^[:space:]]+$'
          or (image_path ~ '^/[^[:space:]]*$' and image_path !~ '^//')
        )
    ) then
      raise exception 'Dining images must use HTTPS URLs or site-root paths';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.publish_hotel_dining_profile(target_hotel_id uuid)
returns public.hotel_dining_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  published_profile public.hotel_dining_profiles;
begin
  if not public.can_manage_hotel_public_content(target_hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can publish dining content';
  end if;

  update public.hotel_dining_profiles
    set active = true,
        updated_at = now(),
        updated_by = auth.uid()
    where hotel_id = target_hotel_id
    returning * into published_profile;

  if published_profile.id is null then
    raise exception 'Dining profile not found';
  end if;

  return published_profile;
end;
$$;

create or replace function public.validate_hotel_spa_publication()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  spa_editor boolean;
  beauty_editor boolean;
  fitness_editor boolean;
  wellness_editor boolean;
  reception_editor boolean;
  unique_image_count integer;
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();

  spa_editor := public.can_manage_hotel_public_content(new.hotel_id);
  reception_editor := spa_editor;
  beauty_editor := spa_editor;
  fitness_editor := spa_editor;
  wellness_editor := spa_editor;

  if not spa_editor or not beauty_editor or not fitness_editor or not wellness_editor or not reception_editor then
    raise exception 'Only the General Manager or hotel IT staff can change Spa & Wellness content';
  end if;

  if new.active then
    if char_length(trim(new.spa_description)) < 80
      or char_length(trim(new.beauty_description)) < 80
      or char_length(trim(new.fitness_description)) < 80
      or char_length(trim(new.wellness_description)) < 80
      or char_length(trim(new.pool_description)) < 80
      or char_length(new.spa_description) > 3000
      or char_length(new.beauty_description) > 3000
      or char_length(new.fitness_description) > 3000
      or char_length(new.wellness_description) > 3000
      or char_length(new.pool_description) > 3000 then
      raise exception 'Write complete descriptions for each spa and wellness experience before publishing';
    end if;

    if cardinality(new.spa_hours) = 0
      or cardinality(new.beauty_hours) = 0
      or cardinality(new.fitness_hours) = 0
      or cardinality(new.wellness_hours) = 0
      or cardinality(new.pool_hours) = 0
      or cardinality(new.spa_etiquette) < 3 then
      raise exception 'Complete opening hours and at least three guest etiquette entries before publishing';
    end if;
    if exists (
      select 1
      from unnest(
        new.spa_hours || new.beauty_hours || new.fitness_hours
        || new.wellness_hours || new.pool_hours
      ) as schedules(schedule)
      where length(trim(schedule)) = 0 or length(schedule) > 250
    ) then
      raise exception 'Remove blank or overly long spa and wellness hours before publishing';
    end if;
    if exists (
      select 1
      from unnest(new.spa_etiquette) as entries(entry)
      where length(entry) > 1000
        or position('|' in entry) = 0
        or length(trim(split_part(entry, '|', 1))) = 0
        or length(trim(split_part(entry, '|', 2))) = 0
    ) then
      raise exception 'Write each etiquette entry as a heading, a vertical bar, and guest guidance';
    end if;

    select count(distinct image_path)
      into unique_image_count
      from unnest(new.image_paths) as images(image_path);
    if unique_image_count < 3 or cardinality(new.image_paths) > 30 then
      raise exception 'Add between three and thirty unique spa and wellness images before publishing';
    end if;
    if exists (
      select 1
      from unnest(new.image_paths) as images(image_path)
      where image_path is null
        or char_length(btrim(image_path)) = 0
        or char_length(btrim(image_path)) > 2048
        or not (
          image_path ~ '^https://[^[:space:]]+$'
          or (image_path ~ '^/[^[:space:]]*$' and image_path !~ '^//')
        )
    ) then
      raise exception 'Spa images must use HTTPS URLs or site-root paths';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.publish_hotel_spa_profile(target_hotel_id uuid)
returns public.hotel_spa_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  published_profile public.hotel_spa_profiles;
begin
  if not public.can_manage_hotel_public_content(target_hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can publish Spa & Wellness content';
  end if;

  update public.hotel_spa_profiles
    set active = true,
        updated_at = now(),
        updated_by = auth.uid()
    where hotel_id = target_hotel_id
    returning * into published_profile;

  if published_profile.id is null then
    raise exception 'Spa & Wellness profile not found';
  end if;

  return published_profile;
end;
$$;

drop policy if exists "Hotel services editors can read their hotel page" on public.hotel_service_pages;
drop policy if exists "Hotel services editors can create their hotel page" on public.hotel_service_pages;
drop policy if exists "Hotel services editors can update their hotel page" on public.hotel_service_pages;
create policy "Public content editors read hotel services page"
  on public.hotel_service_pages for select to authenticated
  using (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors create hotel services page"
  on public.hotel_service_pages for insert to authenticated
  with check (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors update hotel services page"
  on public.hotel_service_pages for update to authenticated
  using (public.can_manage_hotel_public_content(hotel_id))
  with check (public.can_manage_hotel_public_content(hotel_id));

create or replace function public.can_manage_hotel_services(target_hotel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_manage_hotel_public_content(target_hotel_id);
$$;

create or replace function public.validate_hotel_service_page()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  feature jsonb;
  feature_image text;
  feature_link text;
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();

  if not public.can_manage_hotel_public_content(new.hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can manage public hotel content';
  end if;
  if char_length(trim(new.eyebrow)) < 1 or char_length(new.eyebrow) > 70
    or char_length(trim(new.title)) < 1 or char_length(new.title) > 100
    or char_length(trim(new.accent)) < 1 or char_length(new.accent) > 60
    or char_length(trim(new.intro)) < 40 or char_length(new.intro) > 600
    or right(trim(new.title), char_length(trim(new.accent))) <> trim(new.accent) then
    raise exception 'Complete the hotel services page heading and introduction before saving';
  end if;
  if char_length(trim(new.hero_image)) = 0 or char_length(new.hero_image) > 2048
    or position(chr(92) in new.hero_image) > 0
    or not (
      new.hero_image ~ '^https://[^[:space:]]+$'
      or (new.hero_image ~ '^/[^[:space:]]*$' and new.hero_image !~ '^//')
    ) then
    raise exception 'The services banner image must use HTTPS or a site-root path';
  end if;
  if jsonb_typeof(new.features) is distinct from 'array' then
    raise exception 'Service features must be a JSON array';
  end if;
  if jsonb_array_length(new.features) < 4 or jsonb_array_length(new.features) > 8 then
    raise exception 'Add between four and eight service features';
  end if;

  for feature in select value from jsonb_array_elements(new.features)
  loop
    if jsonb_typeof(feature) is distinct from 'object'
      or jsonb_typeof(feature -> 'eyebrow') is distinct from 'string'
      or jsonb_typeof(feature -> 'title') is distinct from 'string'
      or jsonb_typeof(feature -> 'description') is distinct from 'string'
      or jsonb_typeof(feature -> 'image') is distinct from 'string'
      or jsonb_typeof(feature -> 'link') is distinct from 'string'
      or jsonb_typeof(feature -> 'action') is distinct from 'string'
      or char_length(trim(feature ->> 'eyebrow')) = 0
      or char_length(feature ->> 'eyebrow') > 70
      or char_length(trim(feature ->> 'title')) = 0
      or char_length(feature ->> 'title') > 100
      or char_length(trim(feature ->> 'description')) < 40
      or char_length(feature ->> 'description') > 800
      or char_length(trim(feature ->> 'action')) = 0
      or char_length(feature ->> 'action') > 60 then
      raise exception 'Complete each service feature and keep its text within the field limits';
    end if;
    feature_image := feature ->> 'image';
    if char_length(trim(feature_image)) = 0 or char_length(feature_image) > 2048
      or position(chr(92) in feature_image) > 0
      or not (
        feature_image ~ '^https://[^[:space:]]+$'
        or (feature_image ~ '^/[^[:space:]]*$' and feature_image !~ '^//')
      ) then
      raise exception 'Service feature images must use HTTPS or a site-root path';
    end if;
    feature_link := feature ->> 'link';
    if char_length(trim(feature_link)) = 0 or char_length(feature_link) > 300
      or feature_link !~ '^/[^[:space:]]*$' or feature_link ~ '^//'
      or position(chr(92) in feature_link) > 0 then
      raise exception 'Service feature actions must use a site-local route';
    end if;
  end loop;

  return new;
end;
$$;

drop policy if exists "Gallery editors read their hotel gallery" on public.hotel_gallery_items;
drop policy if exists "Gallery editors upload hotel gallery metadata" on public.hotel_gallery_items;
drop policy if exists "Gallery editors update drafts and GM publishes" on public.hotel_gallery_items;
drop policy if exists "Gallery editors delete their own drafts" on public.hotel_gallery_items;
create policy "Public content editors read hotel gallery"
  on public.hotel_gallery_items for select to authenticated
  using (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors create gallery items"
  on public.hotel_gallery_items for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and public.can_manage_hotel_public_content(hotel_id)
  );
create policy "Public content editors update gallery items"
  on public.hotel_gallery_items for update to authenticated
  using (public.can_manage_hotel_public_content(hotel_id))
  with check (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors delete gallery items"
  on public.hotel_gallery_items for delete to authenticated
  using (public.can_manage_hotel_public_content(hotel_id));

create or replace function public.validate_hotel_gallery_item()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.uploaded_by := auth.uid();
  else
    new.uploaded_by := old.uploaded_by;
  end if;

  if not public.can_manage_hotel_public_content(new.hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can manage public hotel content';
  end if;
  if new.storage_path !~ ('^' || new.hotel_id::text || '/gallery/[A-Za-z0-9._-]+$') then
    raise exception 'Gallery media must use the hotel gallery storage folder';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop policy if exists "Hotel teams upload gallery media" on storage.objects;
drop policy if exists "Hotel teams update gallery media" on storage.objects;
drop policy if exists "Hotel teams delete gallery media" on storage.objects;
drop policy if exists "Only GM uploads hotel media" on storage.objects;
drop policy if exists "Only GM updates hotel media" on storage.objects;
create policy "Public content editors upload hotel media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'hotel-public-media'
    and public.can_manage_hotel_public_content((storage.foldername(name))[1]::uuid)
  );
create policy "Public content editors update hotel media"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'hotel-public-media'
    and public.can_manage_hotel_public_content((storage.foldername(name))[1]::uuid)
  )
  with check (
    bucket_id = 'hotel-public-media'
    and public.can_manage_hotel_public_content((storage.foldername(name))[1]::uuid)
  );
create policy "Public content editors delete gallery media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'hotel-public-media'
    and (storage.foldername(name))[2] = 'gallery'
    and public.can_manage_hotel_public_content((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "General manager manages room categories" on public.room_types;
create policy "Public content editors manage room categories" on public.room_types
  for all to authenticated
  using (public.can_manage_hotel_public_content(hotel_id))
  with check (public.can_manage_hotel_public_content(hotel_id));

drop policy if exists "General manager manages hotel amenities" on public.amenities;
create policy "Public content editors manage hotel amenities" on public.amenities
  for all to authenticated
  using (public.can_manage_hotel_public_content(hotel_id))
  with check (public.can_manage_hotel_public_content(hotel_id));

drop policy if exists "General manager manages room amenities" on public.room_type_amenities;
create policy "Public content editors manage room amenities" on public.room_type_amenities
  for all to authenticated
  using (
    exists (
      select 1 from public.room_types rt
      where rt.id = room_type_id
        and public.can_manage_hotel_public_content(rt.hotel_id)
    )
  )
  with check (
    exists (
      select 1 from public.room_types rt
      where rt.id = room_type_id
        and public.can_manage_hotel_public_content(rt.hotel_id)
    )
  );

drop policy if exists "Only GM creates rooms" on public.rooms;
create policy "Public content editors view room inventory" on public.rooms
  for select to authenticated
  using (public.can_manage_hotel_public_content(hotel_id));
create policy "Public content editors create room inventory" on public.rooms
  for insert to authenticated
  with check (public.can_manage_hotel_public_content(hotel_id));

create or replace function public.create_hotel_room_inventory(
  target_hotel_id uuid,
  room_name text,
  room_description text,
  room_max_guests smallint,
  room_base_rate numeric,
  room_currency char(3),
  room_amenities text[],
  room_numbers text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_room_type_id uuid;
  normalized_numbers text[];
begin
  if not public.can_manage_hotel_public_content(target_hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can add room inventory.'
      using errcode = '42501';
  end if;

  if room_name is null or char_length(btrim(room_name)) not between 2 and 100 then
    raise exception 'Room category name must be between 2 and 100 characters.'
      using errcode = '22023';
  end if;
  if room_numbers is null or cardinality(room_numbers) not between 1 and 200 then
    raise exception 'Provide between 1 and 200 physical room numbers.'
      using errcode = '22023';
  end if;

  select array_agg(btrim(room_number) order by btrim(room_number))
    into normalized_numbers
    from unnest(room_numbers) as submitted(room_number)
    where room_number is not null and char_length(btrim(room_number)) between 1 and 32;

  if normalized_numbers is null
    or cardinality(normalized_numbers) is distinct from cardinality(room_numbers)
    or (select count(distinct lower(room_number)) from unnest(normalized_numbers) as submitted(room_number)) is distinct from cardinality(normalized_numbers) then
    raise exception 'Room numbers must be non-empty, unique, and no longer than 32 characters.'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.rooms existing
    join unnest(normalized_numbers) as submitted(room_number)
      on lower(existing.room_number) = lower(submitted.room_number)
    where existing.hotel_id = target_hotel_id
  ) then
    raise exception 'A room number already exists at this hotel.'
      using errcode = '23505';
  end if;

  insert into public.room_types (hotel_id, name, description, max_guests, base_rate, currency, amenities)
  values (
    target_hotel_id, btrim(room_name), coalesce(btrim(room_description), ''),
    room_max_guests, room_base_rate, upper(room_currency), coalesce(room_amenities, '{}')
  )
  returning id into new_room_type_id;

  insert into public.rooms (hotel_id, room_type_id, room_number)
  select target_hotel_id, new_room_type_id, room_number
  from unnest(normalized_numbers) as submitted(room_number);
  return new_room_type_id;
end;
$$;

create or replace function public.create_hotel_room_listing_draft(
  target_hotel_id uuid,
  room_name text,
  room_description text,
  room_max_guests smallint,
  room_base_rate numeric,
  room_currency char(3),
  room_amenities text[],
  room_numbers text[],
  room_image_paths text[],
  room_check_in_details text,
  room_check_out_details text,
  room_arrival_instructions text,
  room_pet_policy text,
  room_children_policy text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_room_type_id uuid;
begin
  if not public.can_manage_hotel_public_content(target_hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can configure room listings.'
      using errcode = '42501';
  end if;

  select public.create_hotel_room_inventory(
    target_hotel_id, room_name, room_description, room_max_guests, room_base_rate,
    room_currency, room_amenities, room_numbers
  ) into new_room_type_id;

  update public.room_types
  set image_paths = coalesce(room_image_paths, '{}'),
      check_in_details = coalesce(room_check_in_details, ''),
      check_out_details = coalesce(room_check_out_details, ''),
      arrival_instructions = coalesce(room_arrival_instructions, ''),
      pet_policy = coalesce(room_pet_policy, ''),
      children_policy = coalesce(room_children_policy, '')
  where id = new_room_type_id and hotel_id = target_hotel_id and not active;

  if not found then
    raise exception 'The room listing draft could not be configured.'
      using errcode = 'P0001';
  end if;

  return new_room_type_id;
end;
$$;

create or replace function public.publish_room_listing(target_room_type_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_hotel_id uuid;
begin
  select hotel_id into target_hotel_id
  from public.room_types
  where id = target_room_type_id
  for update;

  if target_hotel_id is null or not public.can_manage_hotel_public_content(target_hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can publish a room listing.'
      using errcode = '42501';
  end if;

  update public.room_types set active = true where id = target_room_type_id;
end;
$$;
