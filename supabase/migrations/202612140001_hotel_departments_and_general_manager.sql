create table public.hotel_departments (
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  code text not null,
  name text not null,
  description text not null,
  sort_order smallint not null,
  primary key (hotel_id, code)
);

create table public.hotel_department_sections (
  hotel_id uuid not null,
  department_code text not null,
  code text not null,
  name text not null,
  primary key (hotel_id, department_code, code),
  foreign key (hotel_id, department_code)
    references public.hotel_departments(hotel_id, code) on delete cascade
);

create or replace function public.seed_hotel_department_catalog(target_hotel_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.hotel_departments (hotel_id, code, name, description, sort_order)
  values
    (target_hotel_id, 'housekeeping', 'Housekeeping', 'Guest rooms, public areas, linen and room readiness.', 1),
    (target_hotel_id, 'guest_services', 'Guest Services', 'Front desk, reservations, concierge and guest relations.', 2),
    (target_hotel_id, 'event_planning', 'Event Planning', 'Meetings, celebrations, conference services and event setup.', 3),
    (target_hotel_id, 'sales_marketing', 'Sales & Marketing', 'Hotel sales, marketing, revenue strategy and public relations.', 4),
    (target_hotel_id, 'food_preparation', 'Food Preparation', 'Kitchen operations, culinary preparation, pastry and stewarding.', 5),
    (target_hotel_id, 'food_beverage', 'Food & Beverage Services', 'Restaurant, bar, room service and banquet service.', 6),
    (target_hotel_id, 'purchasing', 'Purchasing', 'Procurement, receiving, stock and supplier coordination.', 7),
    (target_hotel_id, 'accounts', 'Accounts', 'Payables, receivables, payroll accounting and general ledger.', 8),
    (target_hotel_id, 'security', 'Security', 'Loss prevention, surveillance and emergency response.', 9),
    (target_hotel_id, 'information_technology', 'Information Technology', 'Hotel systems, network, staff support and information security.', 10),
    (target_hotel_id, 'maintenance', 'Maintenance', 'Building systems, repairs, grounds and preventive maintenance.', 11),
    (target_hotel_id, 'human_resources', 'Human Resource', 'Recruitment, employee relations, learning and benefits.', 12)
  on conflict (hotel_id, code) do nothing;

  insert into public.hotel_department_sections (hotel_id, department_code, code, name)
  values
    (target_hotel_id, 'housekeeping', 'room_attendants', 'Room Attendants'),
    (target_hotel_id, 'housekeeping', 'public_areas', 'Public Areas'),
    (target_hotel_id, 'housekeeping', 'laundry', 'Laundry & Linen'),
    (target_hotel_id, 'housekeeping', 'inspections', 'Room Inspections'),
    (target_hotel_id, 'guest_services', 'front_desk', 'Front Desk'),
    (target_hotel_id, 'guest_services', 'reservations', 'Reservations'),
    (target_hotel_id, 'guest_services', 'concierge', 'Concierge'),
    (target_hotel_id, 'guest_services', 'guest_relations', 'Guest Relations'),
    (target_hotel_id, 'event_planning', 'conference_services', 'Conference Services'),
    (target_hotel_id, 'event_planning', 'banquet_setup', 'Banquet Setup'),
    (target_hotel_id, 'event_planning', 'event_coordination', 'Event Coordination'),
    (target_hotel_id, 'sales_marketing', 'sales', 'Hotel Sales'),
    (target_hotel_id, 'sales_marketing', 'digital_marketing', 'Digital Marketing'),
    (target_hotel_id, 'sales_marketing', 'revenue_management', 'Revenue Management'),
    (target_hotel_id, 'sales_marketing', 'public_relations', 'Public Relations'),
    (target_hotel_id, 'food_preparation', 'hot_kitchen', 'Hot Kitchen'),
    (target_hotel_id, 'food_preparation', 'cold_kitchen', 'Cold Kitchen'),
    (target_hotel_id, 'food_preparation', 'pastry', 'Pastry & Bakery'),
    (target_hotel_id, 'food_preparation', 'stewarding', 'Stewarding'),
    (target_hotel_id, 'food_beverage', 'restaurant', 'Restaurant'),
    (target_hotel_id, 'food_beverage', 'bar', 'Bar'),
    (target_hotel_id, 'food_beverage', 'room_service', 'Room Service'),
    (target_hotel_id, 'food_beverage', 'banquets', 'Banquet Service'),
    (target_hotel_id, 'purchasing', 'procurement', 'Procurement'),
    (target_hotel_id, 'purchasing', 'receiving', 'Receiving'),
    (target_hotel_id, 'purchasing', 'inventory_control', 'Inventory Control'),
    (target_hotel_id, 'accounts', 'accounts_payable', 'Accounts Payable'),
    (target_hotel_id, 'accounts', 'accounts_receivable', 'Accounts Receivable'),
    (target_hotel_id, 'accounts', 'payroll', 'Payroll Accounting'),
    (target_hotel_id, 'accounts', 'general_ledger', 'General Ledger'),
    (target_hotel_id, 'security', 'loss_prevention', 'Loss Prevention'),
    (target_hotel_id, 'security', 'surveillance', 'Surveillance'),
    (target_hotel_id, 'security', 'emergency_response', 'Emergency Response'),
    (target_hotel_id, 'information_technology', 'systems', 'Hotel Systems'),
    (target_hotel_id, 'information_technology', 'network', 'Network & Infrastructure'),
    (target_hotel_id, 'information_technology', 'support', 'Team Support'),
    (target_hotel_id, 'information_technology', 'data_security', 'Data Security'),
    (target_hotel_id, 'maintenance', 'electrical', 'Electrical'),
    (target_hotel_id, 'maintenance', 'plumbing', 'Plumbing'),
    (target_hotel_id, 'maintenance', 'hvac', 'HVAC'),
    (target_hotel_id, 'maintenance', 'grounds', 'Grounds & Building'),
    (target_hotel_id, 'human_resources', 'recruitment', 'Recruitment'),
    (target_hotel_id, 'human_resources', 'employee_relations', 'Employee Relations'),
    (target_hotel_id, 'human_resources', 'learning_development', 'Learning & Development'),
    (target_hotel_id, 'human_resources', 'benefits', 'Benefits & Wellbeing')
  on conflict (hotel_id, department_code, code) do nothing;
end;
$$;

revoke all on function public.seed_hotel_department_catalog(uuid) from public, anon, authenticated;

create or replace function public.seed_new_hotel_departments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_hotel_department_catalog(new.id);
  return new;
end;
$$;

create trigger hotels_seed_departments
  after insert on public.hotels
  for each row execute function public.seed_new_hotel_departments();
revoke all on function public.seed_new_hotel_departments() from public, anon, authenticated;

select public.seed_hotel_department_catalog(id) from public.hotels;

alter table public.hotel_members
  add column access_level text not null default 'department_staff',
  add column subsection text,
  add column permissions text[] not null default '{}';

update public.hotel_members
set department = case lower(coalesce(department, role::text))
  when 'housekeeping' then 'housekeeping'
  when 'front_desk' then 'guest_services'
  when 'guest services' then 'guest_services'
  when 'reservations' then 'guest_services'
  when 'kitchen' then 'food_preparation'
  when 'food preparation' then 'food_preparation'
  when 'bar' then 'food_beverage'
  when 'food & beverage' then 'food_beverage'
  when 'maintenance' then 'maintenance'
  when 'hr' then 'human_resources'
  when 'human resources' then 'human_resources'
  when 'finance' then 'accounts'
  when 'accounts' then 'accounts'
  when 'security' then 'security'
  when 'it' then 'information_technology'
  when 'information technology' then 'information_technology'
  when 'purchasing' then 'purchasing'
  when 'event planning' then 'event_planning'
  when 'sales & marketing' then 'sales_marketing'
  else 'guest_services'
end;

update public.hotel_members
set subsection = case department
  when 'housekeeping' then 'room_attendants'
  when 'guest_services' then 'front_desk'
  when 'event_planning' then 'conference_services'
  when 'sales_marketing' then 'sales'
  when 'food_preparation' then 'hot_kitchen'
  when 'food_beverage' then 'restaurant'
  when 'purchasing' then 'procurement'
  when 'accounts' then 'accounts_payable'
  when 'security' then 'loss_prevention'
  when 'information_technology' then 'systems'
  when 'maintenance' then 'electrical'
  when 'human_resources' then 'recruitment'
end;

alter table public.hotel_members
  add constraint hotel_members_access_level_check
    check (access_level in ('general_manager', 'department_manager', 'subsection_manager', 'department_staff')),
  add constraint hotel_members_department_assignment_check
    check (
      (access_level = 'general_manager' and department is null and subsection is null)
      or (access_level = 'department_manager' and department is not null and subsection is null)
      or (access_level in ('subsection_manager', 'department_staff') and department is not null and subsection is not null)
    ),
  add constraint hotel_members_department_fk
    foreign key (hotel_id, department) references public.hotel_departments(hotel_id, code) on delete restrict,
  add constraint hotel_members_subsection_fk
    foreign key (hotel_id, department, subsection)
    references public.hotel_department_sections(hotel_id, department_code, code) on delete restrict;

create unique index hotel_members_one_general_manager_per_hotel
  on public.hotel_members (hotel_id)
  where access_level = 'general_manager';

create or replace function public.is_general_manager(target_hotel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.hotel_members hm
    where hm.hotel_id = target_hotel_id
      and hm.user_id = (select auth.uid())
      and hm.active
      and hm.access_level = 'general_manager'
  );
$$;

create or replace function public.has_department_permission(
  target_hotel_id uuid,
  target_department text,
  required_permission text,
  target_subsection text default null
)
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
        and hm.department = target_department
        and (
          hm.access_level = 'department_manager'
          or (
            hm.subsection = coalesce(target_subsection, hm.subsection)
            and required_permission = any(hm.permissions)
          )
        )
    );
$$;

create or replace function public.has_hotel_permission(target_hotel_id uuid, required_permission text)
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
        and required_permission = any(hm.permissions)
    );
$$;

create or replace function public.prevent_client_general_manager_assignment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(auth.role(), current_user) not in ('service_role', 'postgres', 'supabase_admin')
    and (new.access_level = 'general_manager' or (tg_op = 'UPDATE' and old.access_level = 'general_manager')) then
    raise exception 'General manager assignments require trusted hotel provisioning.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger hotel_members_protect_general_manager
  before insert or update on public.hotel_members
  for each row execute function public.prevent_client_general_manager_assignment();

create or replace function public.guard_room_status_updates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_general_manager(old.hotel_id) then return new; end if;

  if new.hotel_id <> old.hotel_id
    or new.room_type_id <> old.room_type_id
    or new.room_number <> old.room_number
    or new.floor_label is distinct from old.floor_label then
    raise exception 'Only the general manager can change room inventory details.'
      using errcode = '42501';
  end if;

  if public.has_department_permission(old.hotel_id, 'housekeeping', 'rooms.status.update', 'room_attendants') then
    if new.status not in ('available', 'dirty', 'cleaning') then
      raise exception 'Housekeeping cannot assign this room status.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if public.has_department_permission(old.hotel_id, 'maintenance', 'rooms.status.update', 'electrical') then
    if new.status not in ('available', 'maintenance', 'out_of_service') then
      raise exception 'Maintenance cannot assign this room status.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  raise exception 'Room status updates are not permitted for this account.'
    using errcode = '42501';
end;
$$;

create trigger rooms_guard_department_updates
  before update on public.rooms
  for each row execute function public.guard_room_status_updates();

create or replace function public.guard_service_request_updates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_general_manager(old.hotel_id) then return new; end if;

  if new.id is distinct from old.id
    or new.hotel_id is distinct from old.hotel_id
    or new.reservation_id is distinct from old.reservation_id
    or new.guest_id is distinct from old.guest_id
    or new.department is distinct from old.department
    or new.title is distinct from old.title
    or new.details is distinct from old.details
    or new.created_at is distinct from old.created_at then
    raise exception 'Department staff cannot change guest request identity or content.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger service_requests_guard_department_updates
  before update on public.service_requests
  for each row execute function public.guard_service_request_updates();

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
  if not public.is_general_manager(target_hotel_id) then
    raise exception 'Only the hotel general manager can add room inventory.'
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
    target_hotel_id,
    btrim(room_name),
    coalesce(btrim(room_description), ''),
    room_max_guests,
    room_base_rate,
    upper(room_currency),
    coalesce(room_amenities, '{}')
  )
  returning id into new_room_type_id;

  insert into public.rooms (hotel_id, room_type_id, room_number)
  select target_hotel_id, new_room_type_id, room_number
  from unnest(normalized_numbers) as submitted(room_number);

  return new_room_type_id;
end;
$$;

revoke all on function public.is_general_manager(uuid) from public, anon;
revoke all on function public.has_department_permission(uuid, text, text, text) from public, anon;
revoke all on function public.has_hotel_permission(uuid, text) from public, anon;
revoke all on function public.create_hotel_room_inventory(uuid, text, text, smallint, numeric, char, text[], text[]) from public, anon;
grant execute on function public.is_general_manager(uuid) to authenticated;
grant execute on function public.has_department_permission(uuid, text, text, text) to authenticated;
grant execute on function public.has_hotel_permission(uuid, text) to authenticated;
grant execute on function public.create_hotel_room_inventory(uuid, text, text, smallint, numeric, char, text[], text[]) to authenticated;

alter table public.hotel_departments enable row level security;
alter table public.hotel_department_sections enable row level security;

create policy "Hotel members can view department catalog" on public.hotel_departments
  for select to authenticated using (public.is_hotel_member(hotel_id));
create policy "Hotel members can view department sections" on public.hotel_department_sections
  for select to authenticated using (public.is_hotel_member(hotel_id));
grant select on public.hotel_departments, public.hotel_department_sections to authenticated;

drop policy if exists "Profiles are visible to their owner" on public.profiles;
create policy "Profiles are limited to self and authorized teams" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.hotel_members target
      where target.user_id = public.profiles.id
        and (
          public.is_general_manager(target.hotel_id)
          or public.has_department_permission(target.hotel_id, target.department, 'team.directory.view')
        )
    )
  );

drop policy if exists "Hotel managers manage hotel details" on public.hotels;
create policy "General manager manages hotel details" on public.hotels
  for update to authenticated using (public.is_general_manager(id))
  with check (public.is_general_manager(id));

drop policy if exists "Members can view their hotel team" on public.hotel_members;
drop policy if exists "Managers invite non-owner members" on public.hotel_members;
drop policy if exists "Managers update non-owner membership" on public.hotel_members;
drop policy if exists "Managers remove non-owner members" on public.hotel_members;
create policy "Members view their own access and GM views team" on public.hotel_members
  for select to authenticated using (user_id = (select auth.uid()) or public.is_general_manager(hotel_id));
create policy "Only GM adds department members" on public.hotel_members
  for insert to authenticated with check (
    user_id <> (select auth.uid())
    and access_level <> 'general_manager'
    and public.is_general_manager(hotel_id)
  );
create policy "Only GM changes department access" on public.hotel_members
  for update to authenticated
  using (user_id <> (select auth.uid()) and access_level <> 'general_manager' and public.is_general_manager(hotel_id))
  with check (user_id <> (select auth.uid()) and access_level <> 'general_manager' and public.is_general_manager(hotel_id));
create policy "Only GM removes department members" on public.hotel_members
  for delete to authenticated
  using (user_id <> (select auth.uid()) and access_level <> 'general_manager' and public.is_general_manager(hotel_id));

drop policy if exists "Managers manage room types" on public.room_types;
create policy "General manager manages room categories" on public.room_types
  for all to authenticated
  using (public.is_general_manager(hotel_id))
  with check (public.is_general_manager(hotel_id));

drop policy if exists "Managers maintain hotel amenities" on public.amenities;
create policy "General manager manages hotel amenities" on public.amenities
  for all to authenticated
  using (public.is_general_manager(hotel_id))
  with check (public.is_general_manager(hotel_id));

drop policy if exists "Managers update room amenities" on public.room_type_amenities;
create policy "General manager manages room amenities" on public.room_type_amenities
  for all to authenticated
  using (exists (select 1 from public.room_types rt where rt.id = room_type_id and public.is_general_manager(rt.hotel_id)))
  with check (exists (select 1 from public.room_types rt where rt.id = room_type_id and public.is_general_manager(rt.hotel_id)));

drop policy if exists "Rooms visible to hotel staff" on public.rooms;
drop policy if exists "Room inventory managed by staff" on public.rooms;
create policy "Authorized departments view room inventory" on public.rooms
  for select to authenticated using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'guest_services', 'rooms.view')
    or public.has_department_permission(hotel_id, 'housekeeping', 'rooms.view')
    or public.has_department_permission(hotel_id, 'maintenance', 'rooms.view')
  );
create policy "Only GM creates rooms" on public.rooms
  for insert to authenticated with check (public.is_general_manager(hotel_id));
create policy "GM and assigned departments update rooms" on public.rooms
  for update to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'housekeeping', 'rooms.status.update', 'room_attendants')
    or public.has_department_permission(hotel_id, 'maintenance', 'rooms.status.update', 'electrical')
  )
  with check (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'housekeeping', 'rooms.status.update', 'room_attendants')
    or public.has_department_permission(hotel_id, 'maintenance', 'rooms.status.update', 'electrical')
  );
create policy "Only GM removes rooms" on public.rooms
  for delete to authenticated using (public.is_general_manager(hotel_id));

drop policy if exists "Guests and hotel staff can view reservations" on public.reservations;
drop policy if exists "Authorized hotel staff manage reservations" on public.reservations;
create policy "Guests and guest services view reservations" on public.reservations
  for select to authenticated using (
    guest_id = (select auth.uid())
    or public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'guest_services', 'reservations.view')
  );
create policy "Guest services manage reservations" on public.reservations
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'guest_services', 'reservations.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'guest_services', 'reservations.manage'));

drop policy if exists "Guests and hotel staff view booking guests" on public.reservation_guests;
drop policy if exists "Authorized staff manage booking guests" on public.reservation_guests;
create policy "Guest services view booking guests" on public.reservation_guests
  for select to authenticated using (
    exists (
      select 1 from public.reservations r where r.id = reservation_id
        and (r.guest_id = (select auth.uid()) or public.is_general_manager(r.hotel_id)
          or public.has_department_permission(r.hotel_id, 'guest_services', 'reservations.view'))
    )
  );
create policy "Guest services manage booking guests" on public.reservation_guests
  for all to authenticated
  using (exists (select 1 from public.reservations r where r.id = reservation_id and (public.is_general_manager(r.hotel_id) or public.has_department_permission(r.hotel_id, 'guest_services', 'reservations.manage'))))
  with check (exists (select 1 from public.reservations r where r.id = reservation_id and (public.is_general_manager(r.hotel_id) or public.has_department_permission(r.hotel_id, 'guest_services', 'reservations.manage'))));

drop policy if exists "Guests and hotel staff view reservation messages" on public.reservation_messages;
drop policy if exists "Staff can create reservation messages" on public.reservation_messages;
create policy "Guests and guest services view reservation messages" on public.reservation_messages
  for select to authenticated using (
    exists (select 1 from public.reservations r where r.id = reservation_id
      and (r.guest_id = (select auth.uid()) or public.is_general_manager(r.hotel_id)
        or public.has_department_permission(r.hotel_id, 'guest_services', 'reservations.view'))
      and (visible_to_guest or public.is_general_manager(r.hotel_id) or public.has_department_permission(r.hotel_id, 'guest_services', 'reservations.view')))
  );
create policy "Guest services create reservation messages" on public.reservation_messages
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and exists (select 1 from public.reservations r where r.id = reservation_id
      and (public.is_general_manager(r.hotel_id) or public.has_department_permission(r.hotel_id, 'guest_services', 'reservations.manage')))
  );

drop policy if exists "Managers moderate hotel reviews" on public.hotel_reviews;
create policy "Only GM moderates hotel reviews" on public.hotel_reviews
  for update to authenticated using (public.is_general_manager(hotel_id))
  with check (public.is_general_manager(hotel_id));
drop policy if exists "Published hotel reviews are public" on public.hotel_reviews;
create policy "Guests see published reviews and GM sees hotel reviews" on public.hotel_reviews
  for select to anon, authenticated using (
    status = 'published' and exists (select 1 from public.hotels h where h.id = hotel_id and h.published)
    or public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'guest_services', 'reviews.view')
  );

drop policy if exists "Managers maintain nightly rates" on public.nightly_rates;
create policy "GM and revenue management maintain rates" on public.nightly_rates
  for all to authenticated
  using (
    exists (select 1 from public.room_types rt where rt.id = room_type_id
      and (public.is_general_manager(rt.hotel_id)
        or public.has_department_permission(rt.hotel_id, 'sales_marketing', 'rates.manage', 'revenue_management')))
  )
  with check (
    exists (select 1 from public.room_types rt where rt.id = room_type_id
      and (public.is_general_manager(rt.hotel_id)
        or public.has_department_permission(rt.hotel_id, 'sales_marketing', 'rates.manage', 'revenue_management')))
  );

drop policy if exists "Active guests view their stay requests" on public.service_requests;
drop policy if exists "Active guests create requests for their stay" on public.service_requests;
drop policy if exists "Hotel teams manage guest requests" on public.service_requests;
drop policy if exists "Guests and hotel teams view service conversations" on public.service_request_messages;
drop policy if exists "Active guests and hotel teams add service messages" on public.service_request_messages;
alter table public.service_requests drop constraint if exists service_requests_department_check;
alter table public.service_requests alter column department type text using (
  case department::text
    when 'front_desk' then 'guest_services'
    when 'housekeeping' then 'housekeeping'
    when 'kitchen' then 'food_preparation'
    when 'bar' then 'food_beverage'
    when 'maintenance' then 'maintenance'
    else 'guest_services'
  end
);
alter table public.service_requests
  add constraint service_requests_department_check
  check (department in (
    'housekeeping', 'guest_services', 'event_planning', 'sales_marketing',
    'food_preparation', 'food_beverage', 'purchasing', 'accounts', 'security',
    'information_technology', 'maintenance', 'human_resources'
  ));
create policy "Guests and assigned departments view service requests" on public.service_requests
  for select to authenticated using (
    (guest_id = (select auth.uid()) and public.is_active_stay_guest(reservation_id))
    or public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, department, 'requests.view')
  );
create policy "Active guests create requests for guest-facing departments" on public.service_requests
  for insert to authenticated with check (
    guest_id = (select auth.uid())
    and public.is_active_stay_guest(reservation_id)
    and department in (
      'guest_services', 'housekeeping', 'event_planning', 'food_preparation',
      'food_beverage', 'accounts', 'security', 'information_technology', 'maintenance'
    )
    and exists (
      select 1 from public.reservations r
      where r.id = reservation_id and r.hotel_id = public.service_requests.hotel_id
    )
  );
create policy "Hotel teams manage assigned service requests" on public.service_requests
  for update to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, department, 'requests.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, department, 'requests.manage'));
create policy "Guests and assigned departments view service conversations" on public.service_request_messages
  for select to authenticated using (
    exists (select 1 from public.service_requests sr where sr.id = service_request_id
      and ((sr.guest_id = (select auth.uid()) and public.is_active_stay_guest(sr.reservation_id))
        or public.is_general_manager(sr.hotel_id)
        or public.has_department_permission(sr.hotel_id, sr.department, 'requests.view')))
  );
create policy "Guests and assigned departments add service messages" on public.service_request_messages
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and exists (select 1 from public.service_requests sr where sr.id = service_request_id
      and ((sr.guest_id = (select auth.uid()) and public.is_active_stay_guest(sr.reservation_id))
        or public.is_general_manager(sr.hotel_id)
        or public.has_department_permission(sr.hotel_id, sr.department, 'requests.manage')))
  );

drop policy if exists "Housekeeping teams manage cleaning tasks" on public.housekeeping_tasks;
create policy "Housekeeping manages assigned cleaning tasks" on public.housekeeping_tasks
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'housekeeping', 'housekeeping.tasks.manage', 'room_attendants'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'housekeeping', 'housekeeping.tasks.manage', 'room_attendants'));

drop policy if exists "Sales staff manage leads" on public.leads;
drop policy if exists "Sales staff manage lead activities" on public.lead_activities;
drop policy if exists "Sales staff manage campaigns" on public.lead_campaigns;
create policy "Sales and marketing manage leads" on public.leads
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'sales_marketing', 'leads.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'sales_marketing', 'leads.manage'));
create policy "Sales and marketing manage lead activities" on public.lead_activities
  for all to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id and (public.is_general_manager(l.hotel_id) or public.has_department_permission(l.hotel_id, 'sales_marketing', 'leads.manage'))))
  with check (exists (select 1 from public.leads l where l.id = lead_id and (public.is_general_manager(l.hotel_id) or public.has_department_permission(l.hotel_id, 'sales_marketing', 'leads.manage'))));
create policy "Sales and marketing manage campaigns" on public.lead_campaigns
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'sales_marketing', 'campaigns.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'sales_marketing', 'campaigns.manage'));

drop policy if exists "HR records are restricted to managers and HR" on public.staff_records;
drop policy if exists "Managers and HR manage shifts" on public.staff_shifts;
drop policy if exists "Managers and HR manage employee documents" on public.staff_documents;
drop policy if exists "Managers and HR manage employee training" on public.staff_training;
drop policy if exists "Managers and HR manage performance reviews" on public.performance_reviews;
drop policy if exists "Staff can view and request own leave" on public.time_off_requests;
drop policy if exists "Managers and HR review leave requests" on public.time_off_requests;
create policy "GM and HR manage confidential staff records" on public.staff_records
  for all to authenticated using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.records.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.records.manage'));
create policy "Department leaders manage their shifts" on public.staff_shifts
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, department, 'staff.shifts.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, department, 'staff.shifts.manage'));
create policy "GM and HR manage employee documents" on public.staff_documents
  for all to authenticated using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.documents.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.documents.manage'));
create policy "GM and department leaders manage employee training" on public.staff_training
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.training.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.training.manage'));
create policy "GM and HR manage performance reviews" on public.performance_reviews
  for all to authenticated using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.reviews.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.reviews.manage'));
create policy "Staff manage own leave and HR reviews" on public.time_off_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.leave.manage'));
create policy "Staff submit own leave request" on public.time_off_requests
  for insert to authenticated with check (user_id = (select auth.uid()) and public.is_hotel_member(hotel_id));
create policy "GM and HR review leave requests" on public.time_off_requests
  for update to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.leave.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'human_resources', 'hr.leave.manage'));

drop policy if exists "Finance records are restricted" on public.financial_transactions;
create policy "Accounts and GM manage financial records" on public.financial_transactions
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'accounts', 'accounts.transactions.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'accounts', 'accounts.transactions.manage'));

drop policy if exists "Managers administer channel connections" on public.channel_connections;
create policy "GM and sales marketing administer channels" on public.channel_connections
  for all to authenticated
  using (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'sales_marketing', 'channels.manage'))
  with check (public.is_general_manager(hotel_id) or public.has_department_permission(hotel_id, 'sales_marketing', 'channels.manage'));

drop policy if exists "Hotel managers view audit events" on public.audit_events;
create policy "Only GM views hotel audit events" on public.audit_events
  for select to authenticated using (hotel_id is not null and public.is_general_manager(hotel_id));

drop policy if exists "Hotel teams upload public media" on storage.objects;
drop policy if exists "Hotel teams update public media" on storage.objects;
create policy "Only GM uploads hotel media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'hotel-public-media'
    and public.is_general_manager((storage.foldername(name))[1]::uuid)
  );
create policy "Only GM updates hotel media" on storage.objects
  for update to authenticated
  using (bucket_id = 'hotel-public-media' and public.is_general_manager((storage.foldername(name))[1]::uuid))
  with check (bucket_id = 'hotel-public-media' and public.is_general_manager((storage.foldername(name))[1]::uuid));

drop policy if exists "Hotel managers access private documents" on storage.objects;
drop policy if exists "Hotel managers upload private documents" on storage.objects;
create policy "GM and HR access private documents" on storage.objects
  for select to authenticated using (
    bucket_id = 'hotel-private-documents'
    and (public.is_general_manager((storage.foldername(name))[1]::uuid)
      or public.has_department_permission((storage.foldername(name))[1]::uuid, 'human_resources', 'hr.documents.manage'))
  );
create policy "GM and HR upload private documents" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'hotel-private-documents'
    and (public.is_general_manager((storage.foldername(name))[1]::uuid)
      or public.has_department_permission((storage.foldername(name))[1]::uuid, 'human_resources', 'hr.documents.manage'))
  );
