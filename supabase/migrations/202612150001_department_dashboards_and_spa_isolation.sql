create or replace function public.seed_hotel_spa_department()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.hotel_departments (hotel_id, code, name, description, sort_order)
  values (new.id, 'spa_wellness', 'Spa & Wellness', 'Spa treatments, wellness experiences and restorative guest care.', 13)
  on conflict (hotel_id, code) do nothing;

  insert into public.hotel_department_sections (hotel_id, department_code, code, name)
  values
    (new.id, 'spa_wellness', 'spa_reception', 'Spa Reception'),
    (new.id, 'spa_wellness', 'massage_therapy', 'Massage Therapy'),
    (new.id, 'spa_wellness', 'beauty_treatments', 'Beauty Treatments'),
    (new.id, 'spa_wellness', 'wellness_experiences', 'Wellness Experiences'),
    (new.id, 'spa_wellness', 'fitness', 'Fitness & Movement')
  on conflict (hotel_id, department_code, code) do nothing;

  return new;
end;
$$;

create trigger hotels_seed_spa_department
  after insert on public.hotels
  for each row execute function public.seed_hotel_spa_department();
revoke all on function public.seed_hotel_spa_department() from public, anon, authenticated;

insert into public.hotel_departments (hotel_id, code, name, description, sort_order)
select id, 'spa_wellness', 'Spa & Wellness', 'Spa treatments, wellness experiences and restorative guest care.', 13
from public.hotels
on conflict (hotel_id, code) do nothing;

insert into public.hotel_department_sections (hotel_id, department_code, code, name)
select h.id, 'spa_wellness', section.code, section.name
from public.hotels h
cross join (values
  ('spa_reception', 'Spa Reception'),
  ('massage_therapy', 'Massage Therapy'),
  ('beauty_treatments', 'Beauty Treatments'),
  ('wellness_experiences', 'Wellness Experiences'),
  ('fitness', 'Fitness & Movement')
) as section(code, name)
on conflict (hotel_id, department_code, code) do nothing;

drop policy if exists "Hotel members can view department catalog" on public.hotel_departments;
create policy "Members view their department catalog" on public.hotel_departments
  for select to authenticated using (
    public.is_general_manager(hotel_id)
    or exists (
      select 1 from public.hotel_members hm
      where hm.hotel_id = public.hotel_departments.hotel_id
        and hm.user_id = (select auth.uid())
        and hm.active
        and hm.department = public.hotel_departments.code
    )
  );

drop policy if exists "Hotel members can view department sections" on public.hotel_department_sections;
create policy "Members view their department sections" on public.hotel_department_sections
  for select to authenticated using (
    public.is_general_manager(hotel_id)
    or exists (
      select 1 from public.hotel_members hm
      where hm.hotel_id = public.hotel_department_sections.hotel_id
        and hm.user_id = (select auth.uid())
        and hm.active
        and hm.department = public.hotel_department_sections.department_code
        and (hm.access_level = 'department_manager' or hm.subsection = public.hotel_department_sections.code)
    )
  );

drop policy if exists "Active room types can be viewed publicly" on public.room_types;
create policy "Published active room types are public" on public.room_types
  for select to anon, authenticated using (
    active and exists (select 1 from public.hotels h where h.id = hotel_id and h.published)
  );
create policy "Assigned departments view room categories" on public.room_types
  for select to authenticated using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'guest_services', 'rooms.view')
    or public.has_department_permission(hotel_id, 'housekeeping', 'rooms.view')
    or public.has_department_permission(hotel_id, 'maintenance', 'rooms.view')
  );

drop policy if exists "Hotel amenities can be browsed" on public.amenities;
create policy "Published hotel amenities are public" on public.amenities
  for select to anon, authenticated using (
    exists (select 1 from public.hotels h where h.id = hotel_id and h.published)
  );
create policy "Assigned departments view hotel amenities" on public.amenities
  for select to authenticated using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'guest_services', 'rooms.view')
    or public.has_department_permission(hotel_id, 'housekeeping', 'rooms.view')
    or public.has_department_permission(hotel_id, 'maintenance', 'rooms.view')
  );

drop policy if exists "Room amenities follow room type visibility" on public.room_type_amenities;
create policy "Published room amenities are public" on public.room_type_amenities
  for select to anon, authenticated using (
    exists (
      select 1 from public.room_types rt
      where rt.id = room_type_id and rt.hotel_id = public.room_type_amenities.hotel_id
        and rt.active
        and exists (select 1 from public.hotels h where h.id = rt.hotel_id and h.published)
    )
  );
create policy "Assigned departments view room amenities" on public.room_type_amenities
  for select to authenticated using (
    exists (
      select 1 from public.room_types rt
      where rt.id = room_type_id and rt.hotel_id = public.room_type_amenities.hotel_id
        and (
          public.is_general_manager(rt.hotel_id)
          or public.has_department_permission(rt.hotel_id, 'guest_services', 'rooms.view')
          or public.has_department_permission(rt.hotel_id, 'housekeeping', 'rooms.view')
          or public.has_department_permission(rt.hotel_id, 'maintenance', 'rooms.view')
        )
    )
  );

drop policy if exists "Rates visible for published hotels or to staff" on public.nightly_rates;
create policy "Published room rates are public" on public.nightly_rates
  for select to anon, authenticated using (
    exists (
      select 1 from public.room_types rt
      join public.hotels h on h.id = rt.hotel_id
      where rt.id = room_type_id and rt.active and h.published
    )
  );
create policy "Assigned departments view room rates" on public.nightly_rates
  for select to authenticated using (
    exists (
      select 1 from public.room_types rt
      where rt.id = room_type_id
        and (
          public.is_general_manager(rt.hotel_id)
          or public.has_department_permission(rt.hotel_id, 'guest_services', 'rooms.view')
          or public.has_department_permission(rt.hotel_id, 'housekeeping', 'rooms.view')
          or public.has_department_permission(rt.hotel_id, 'maintenance', 'rooms.view')
        )
    )
  );

create table public.spa_treatments (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  category text not null check (category in ('massage', 'beauty', 'wellness', 'fitness')),
  subsection text not null default 'wellness_experiences'
    check (subsection in ('spa_reception', 'massage_therapy', 'beauty_treatments', 'wellness_experiences', 'fitness')),
  duration_minutes smallint not null check (duration_minutes between 10 and 480),
  base_price numeric(12,2) not null check (base_price >= 0),
  currency char(3) not null default 'NGN',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (hotel_id, id),
  unique (hotel_id, name),
  unique (hotel_id, id, subsection)
);

create table public.spa_appointments (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  treatment_id uuid,
  subsection text not null default 'wellness_experiences'
    check (subsection in ('spa_reception', 'massage_therapy', 'beauty_treatments', 'wellness_experiences', 'fitness')),
  treatment_name text not null check (char_length(btrim(treatment_name)) between 2 and 120),
  guest_name text not null check (char_length(btrim(guest_name)) between 1 and 160),
  scheduled_start timestamptz not null,
  duration_minutes smallint not null check (duration_minutes between 10 and 480),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show')),
  created_at timestamptz not null default now(),
  foreign key (hotel_id, treatment_id, subsection) references public.spa_treatments(hotel_id, id, subsection) on delete set null (treatment_id)
);

create index spa_appointments_hotel_schedule_idx
  on public.spa_appointments (hotel_id, scheduled_start)
  where status in ('scheduled', 'confirmed', 'in_progress');

alter table public.spa_treatments enable row level security;
alter table public.spa_appointments enable row level security;

revoke all on public.spa_treatments, public.spa_appointments from public, anon, authenticated;
grant select, insert, update, delete on public.spa_treatments, public.spa_appointments to authenticated;

create policy "Spa department and GM view spa treatments" on public.spa_treatments
  for select to authenticated using (
    public.has_department_permission(hotel_id, 'spa_wellness', 'spa.dashboard.view', subsection)
  );
create policy "Spa department and GM manage treatment menu" on public.spa_treatments
  for all to authenticated
  using (public.has_department_permission(hotel_id, 'spa_wellness', 'spa.catalog.manage', subsection))
  with check (public.has_department_permission(hotel_id, 'spa_wellness', 'spa.catalog.manage', subsection));

create policy "Spa department and GM view spa appointments" on public.spa_appointments
  for select to authenticated using (
    public.has_department_permission(hotel_id, 'spa_wellness', 'spa.dashboard.view', subsection)
  );
create policy "Spa department and GM manage spa appointments" on public.spa_appointments
  for all to authenticated
  using (public.has_department_permission(hotel_id, 'spa_wellness', 'spa.appointments.manage', subsection))
  with check (public.has_department_permission(hotel_id, 'spa_wellness', 'spa.appointments.manage', subsection));
