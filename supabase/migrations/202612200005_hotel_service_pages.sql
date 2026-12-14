create table if not exists public.hotel_service_pages (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  eyebrow text not null default 'DISCOVER',
  title text not null default 'Our Services',
  accent text not null default 'Services',
  intro text not null default '',
  hero_image text not null default '/images/rooms/rooms-banner.jpg',
  features jsonb not null default '[]'::jsonb,
  active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id)
);

alter table public.hotel_service_pages enable row level security;

create or replace function public.can_manage_hotel_services(target_hotel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_department_permission(
    target_hotel_id,
    'guest_services',
    'services.content.manage'
  );
$$;

revoke all on function public.can_manage_hotel_services(uuid) from public, anon;
grant execute on function public.can_manage_hotel_services(uuid) to authenticated;

create policy "Published hotel services page is publicly readable"
  on public.hotel_service_pages for select
  using (active = true);

create policy "Hotel services editors can read their hotel page"
  on public.hotel_service_pages for select to authenticated
  using (public.can_manage_hotel_services(hotel_id));

create policy "Hotel services editors can create their hotel page"
  on public.hotel_service_pages for insert to authenticated
  with check (public.can_manage_hotel_services(hotel_id));

create policy "Hotel services editors can update their hotel page"
  on public.hotel_service_pages for update to authenticated
  using (public.can_manage_hotel_services(hotel_id))
  with check (public.can_manage_hotel_services(hotel_id));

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
    if new.active is distinct from old.active and not public.is_general_manager(new.hotel_id) then
      raise exception 'Only a general manager can change hotel services publication status';
    end if;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();

  if not public.can_manage_hotel_services(new.hotel_id) then
    raise exception 'You do not have permission to manage hotel services content';
  end if;
  if new.active and not public.is_general_manager(new.hotel_id) then
    raise exception 'Only a general manager can publish hotel services content';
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

drop trigger if exists validate_hotel_service_page on public.hotel_service_pages;
create trigger validate_hotel_service_page
  before insert or update on public.hotel_service_pages
  for each row execute function public.validate_hotel_service_page();

grant select (
  hotel_id, eyebrow, title, accent, intro, hero_image, features, active
) on public.hotel_service_pages to anon;
grant select, insert, update on public.hotel_service_pages to authenticated;
