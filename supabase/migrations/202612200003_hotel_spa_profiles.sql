create table if not exists public.hotel_spa_profiles (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  spa_description text not null default '',
  spa_hours text[] not null default '{}',
  beauty_description text not null default '',
  beauty_hours text[] not null default '{}',
  fitness_description text not null default '',
  fitness_hours text[] not null default '{}',
  wellness_description text not null default '',
  wellness_hours text[] not null default '{}',
  pool_description text not null default '',
  pool_hours text[] not null default '{}',
  spa_etiquette text[] not null default '{}',
  image_paths text[] not null default '{}',
  active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id)
);

alter table public.hotel_spa_profiles enable row level security;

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
  select public.has_department_permission(
    target_hotel_id,
    'spa_wellness',
    'spa.content.manage',
    target_subsection
  );
$$;

revoke all on function public.can_manage_hotel_spa(uuid, text) from public, anon;
grant execute on function public.can_manage_hotel_spa(uuid, text) to authenticated;

create policy "Published spa profile is publicly readable"
  on public.hotel_spa_profiles for select
  using (active = true);

create policy "Spa editors can read their hotel profile"
  on public.hotel_spa_profiles for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_spa(hotel_id, 'spa_reception')
    or public.can_manage_hotel_spa(hotel_id, 'massage_therapy')
    or public.can_manage_hotel_spa(hotel_id, 'beauty_treatments')
    or public.can_manage_hotel_spa(hotel_id, 'wellness_experiences')
    or public.can_manage_hotel_spa(hotel_id, 'fitness')
  );

create policy "Spa editors can create their hotel profile"
  on public.hotel_spa_profiles for insert to authenticated
  with check (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_spa(hotel_id, 'spa_reception')
    or public.can_manage_hotel_spa(hotel_id, 'massage_therapy')
    or public.can_manage_hotel_spa(hotel_id, 'beauty_treatments')
    or public.can_manage_hotel_spa(hotel_id, 'wellness_experiences')
    or public.can_manage_hotel_spa(hotel_id, 'fitness')
  );

create policy "Spa editors can update their hotel profile"
  on public.hotel_spa_profiles for update to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_spa(hotel_id, 'spa_reception')
    or public.can_manage_hotel_spa(hotel_id, 'massage_therapy')
    or public.can_manage_hotel_spa(hotel_id, 'beauty_treatments')
    or public.can_manage_hotel_spa(hotel_id, 'wellness_experiences')
    or public.can_manage_hotel_spa(hotel_id, 'fitness')
  )
  with check (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_spa(hotel_id, 'spa_reception')
    or public.can_manage_hotel_spa(hotel_id, 'massage_therapy')
    or public.can_manage_hotel_spa(hotel_id, 'beauty_treatments')
    or public.can_manage_hotel_spa(hotel_id, 'wellness_experiences')
    or public.can_manage_hotel_spa(hotel_id, 'fitness')
  );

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

  spa_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_spa(new.hotel_id, 'spa_reception')
    or public.can_manage_hotel_spa(new.hotel_id, 'massage_therapy');
  reception_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_spa(new.hotel_id, 'spa_reception');
  beauty_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_spa(new.hotel_id, 'beauty_treatments');
  fitness_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_spa(new.hotel_id, 'fitness');
  wellness_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_spa(new.hotel_id, 'wellness_experiences');

  if tg_op = 'UPDATE' then
    if not spa_editor and (
      new.spa_description is distinct from old.spa_description
      or new.spa_hours is distinct from old.spa_hours
    ) then
      raise exception 'You do not have permission to change spa treatment content';
    end if;
    if not beauty_editor and (
      new.beauty_description is distinct from old.beauty_description
      or new.beauty_hours is distinct from old.beauty_hours
    ) then
      raise exception 'You do not have permission to change beauty treatment content';
    end if;
    if not fitness_editor and (
      new.fitness_description is distinct from old.fitness_description
      or new.fitness_hours is distinct from old.fitness_hours
      or new.pool_description is distinct from old.pool_description
      or new.pool_hours is distinct from old.pool_hours
    ) then
      raise exception 'You do not have permission to change fitness and pool content';
    end if;
    if not wellness_editor and (
      new.wellness_description is distinct from old.wellness_description
      or new.wellness_hours is distinct from old.wellness_hours
    ) then
      raise exception 'You do not have permission to change wellness experience content';
    end if;
    if not reception_editor and new.spa_etiquette is distinct from old.spa_etiquette then
      raise exception 'You do not have permission to change spa etiquette';
    end if;
  else
    if not spa_editor and (new.spa_description <> '' or cardinality(new.spa_hours) <> 0) then
      raise exception 'You do not have permission to create spa treatment content';
    end if;
    if not beauty_editor and (new.beauty_description <> '' or cardinality(new.beauty_hours) <> 0) then
      raise exception 'You do not have permission to create beauty treatment content';
    end if;
    if not fitness_editor and (
      new.fitness_description <> '' or cardinality(new.fitness_hours) <> 0
      or new.pool_description <> '' or cardinality(new.pool_hours) <> 0
    ) then
      raise exception 'You do not have permission to create fitness and pool content';
    end if;
    if not wellness_editor and (new.wellness_description <> '' or cardinality(new.wellness_hours) <> 0) then
      raise exception 'You do not have permission to create wellness experience content';
    end if;
    if not reception_editor and cardinality(new.spa_etiquette) <> 0 then
      raise exception 'You do not have permission to create spa etiquette';
    end if;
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
          image_path ~ '^https?://[^[:space:]]+$'
          or (image_path ~ '^/[^[:space:]]*$' and image_path !~ '^//')
        )
    ) then
      raise exception 'Spa images must use HTTPS URLs or site-root paths';
    end if;
  end if;

  if new.active and not public.is_general_manager(new.hotel_id) then
    raise exception 'Only a general manager can publish Spa & Wellness content';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_hotel_spa_publication on public.hotel_spa_profiles;
create trigger validate_hotel_spa_publication
  before insert or update on public.hotel_spa_profiles
  for each row execute function public.validate_hotel_spa_publication();

create or replace function public.publish_hotel_spa_profile(target_hotel_id uuid)
returns public.hotel_spa_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  published_profile public.hotel_spa_profiles;
begin
  if not public.is_general_manager(target_hotel_id) then
    raise exception 'Only a general manager can publish Spa & Wellness content';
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

revoke all on function public.publish_hotel_spa_profile(uuid) from public, anon;
grant execute on function public.publish_hotel_spa_profile(uuid) to authenticated;

grant select (
  spa_description, spa_hours, beauty_description, beauty_hours,
  fitness_description, fitness_hours, wellness_description,
  wellness_hours, pool_description, pool_hours, spa_etiquette,
  image_paths, active
) on public.hotel_spa_profiles to anon;
grant select on public.hotel_spa_profiles to authenticated;
grant insert, update on public.hotel_spa_profiles to authenticated;
