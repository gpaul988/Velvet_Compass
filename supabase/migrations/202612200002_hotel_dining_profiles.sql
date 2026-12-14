create table if not exists public.hotel_dining_profiles (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  restaurant_name text not null default 'The Restaurant',
  restaurant_description text not null default '',
  restaurant_hours text[] not null default '{}',
  restaurant_dress_code text not null default '',
  restaurant_terrace text not null default '',
  bar_name text not null default 'The Bar',
  bar_description text not null default '',
  bar_hours text[] not null default '{}',
  bar_highlights text[] not null default '{}',
  image_paths text[] not null default '{}',
  active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id)
);

alter table public.hotel_dining_profiles enable row level security;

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
  select public.has_department_permission(
    target_hotel_id,
    'food_beverage',
    'content.manage',
    target_subsection
  );
$$;

revoke all on function public.can_manage_hotel_dining(uuid, text) from public, anon;
grant execute on function public.can_manage_hotel_dining(uuid, text) to authenticated;

create policy "Published dining profile is publicly readable"
  on public.hotel_dining_profiles for select
  using (active = true);

create policy "Dining editors can read their hotel profile"
  on public.hotel_dining_profiles for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_dining(hotel_id, 'restaurant')
    or public.can_manage_hotel_dining(hotel_id, 'bar')
  );

create policy "Dining editors can create their hotel profile"
  on public.hotel_dining_profiles for insert to authenticated
  with check (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_dining(hotel_id, 'restaurant')
    or public.can_manage_hotel_dining(hotel_id, 'bar')
  );

create policy "Dining editors can update their hotel profile"
  on public.hotel_dining_profiles for update to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_dining(hotel_id, 'restaurant')
    or public.can_manage_hotel_dining(hotel_id, 'bar')
  )
  with check (
    public.is_general_manager(hotel_id)
    or public.can_manage_hotel_dining(hotel_id, 'restaurant')
    or public.can_manage_hotel_dining(hotel_id, 'bar')
  );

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

  restaurant_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_dining(new.hotel_id, 'restaurant');
  bar_editor := public.is_general_manager(new.hotel_id)
    or public.can_manage_hotel_dining(new.hotel_id, 'bar');

  if tg_op = 'UPDATE' then
    if not restaurant_editor and (
      new.restaurant_name is distinct from old.restaurant_name
      or new.restaurant_description is distinct from old.restaurant_description
      or new.restaurant_hours is distinct from old.restaurant_hours
      or new.restaurant_dress_code is distinct from old.restaurant_dress_code
      or new.restaurant_terrace is distinct from old.restaurant_terrace
    ) then
      raise exception 'You do not have permission to change restaurant content';
    end if;
    if not bar_editor and (
      new.bar_name is distinct from old.bar_name
      or new.bar_description is distinct from old.bar_description
      or new.bar_hours is distinct from old.bar_hours
      or new.bar_highlights is distinct from old.bar_highlights
    ) then
      raise exception 'You do not have permission to change bar content';
    end if;
  else
    if not restaurant_editor and (
      new.restaurant_name is distinct from 'The Restaurant'
      or new.restaurant_description <> ''
      or cardinality(new.restaurant_hours) <> 0
      or new.restaurant_dress_code <> ''
      or new.restaurant_terrace <> ''
    ) then
      raise exception 'You do not have permission to create restaurant content';
    end if;
    if not bar_editor and (
      new.bar_name is distinct from 'The Bar'
      or new.bar_description <> ''
      or cardinality(new.bar_hours) <> 0
      or cardinality(new.bar_highlights) <> 0
    ) then
      raise exception 'You do not have permission to create bar content';
    end if;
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

  if new.active and not public.is_general_manager(new.hotel_id) then
    raise exception 'Only a general manager can publish dining content';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_hotel_dining_publication
  on public.hotel_dining_profiles;
create trigger validate_hotel_dining_publication
  before insert or update on public.hotel_dining_profiles
  for each row execute function public.validate_hotel_dining_publication();

create or replace function public.publish_hotel_dining_profile(target_hotel_id uuid)
returns public.hotel_dining_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  published_profile public.hotel_dining_profiles;
begin
  if not public.is_general_manager(target_hotel_id) then
    raise exception 'Only a general manager can publish dining content';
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

revoke all on function public.publish_hotel_dining_profile(uuid) from public;
grant execute on function public.publish_hotel_dining_profile(uuid) to authenticated;

grant select (
  restaurant_name, restaurant_description, restaurant_hours,
  restaurant_dress_code, restaurant_terrace, bar_name,
  bar_description, bar_hours, bar_highlights, image_paths, active
) on public.hotel_dining_profiles to anon;
grant select on public.hotel_dining_profiles to authenticated;
grant insert, update on public.hotel_dining_profiles to authenticated;
