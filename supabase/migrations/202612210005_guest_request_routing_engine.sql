alter table public.service_requests
  add column if not exists parent_request_id uuid references public.service_requests(id) on delete cascade,
  add column if not exists routing_rule_id uuid,
  add column if not exists board_name text,
  add column if not exists guest_routing_message text,
  add column if not exists approval_required boolean not null default false;

alter table public.reservations
  add column if not exists guest_tier text not null default 'standard'
    check (guest_tier in ('standard', 'loyalty', 'vip'));

alter table public.service_requests
  drop constraint if exists service_requests_department_check,
  add constraint service_requests_department_check
    check (department in (
      'housekeeping', 'guest_services', 'event_planning', 'sales_marketing',
      'food_preparation', 'food_beverage', 'purchasing', 'accounts', 'security',
      'information_technology', 'maintenance', 'human_resources', 'spa_wellness'
    ));

insert into public.hotel_departments (hotel_id, code, name, description, sort_order)
select hotel.id, 'spa_wellness', 'Spa & Wellness', 'Treatments, fitness, pool, sauna and wellbeing experiences.', 13
from public.hotels hotel
on conflict (hotel_id, code) do nothing;

insert into public.hotel_department_sections (hotel_id, department_code, code, name)
select hotel.id, 'spa_wellness', section.code, section.name
from public.hotels hotel
cross join (values
  ('spa_reception', 'Spa Reception'),
  ('treatments', 'Treatments'),
  ('fitness', 'Fitness & Wellness')
) as section(code, name)
on conflict (hotel_id, department_code, code) do nothing;

create or replace function public.seed_hotel_spa_department()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.hotel_departments (hotel_id, code, name, description, sort_order)
  values (new.id, 'spa_wellness', 'Spa & Wellness', 'Treatments, fitness, pool, sauna and wellbeing experiences.', 13)
  on conflict (hotel_id, code) do nothing;
  insert into public.hotel_department_sections (hotel_id, department_code, code, name)
  values
    (new.id, 'spa_wellness', 'spa_reception', 'Spa Reception'),
    (new.id, 'spa_wellness', 'treatments', 'Treatments'),
    (new.id, 'spa_wellness', 'fitness', 'Fitness & Wellness')
  on conflict (hotel_id, department_code, code) do nothing;
  return new;
end;
$$;

create trigger hotels_seed_spa_department
  after insert on public.hotels
  for each row execute function public.seed_hotel_spa_department();
revoke all on function public.seed_hotel_spa_department() from public, anon, authenticated;

create index if not exists service_requests_parent_request_idx
  on public.service_requests (parent_request_id)
  where parent_request_id is not null;

create table public.service_request_routing_rules (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  categories text[] not null default '{}',
  sub_categories text[] not null default '{}',
  keywords text[] not null default '{}',
  room_type_ids uuid[] not null default '{}',
  guest_tiers text[] not null default '{}'
    check (guest_tiers <@ array['standard', 'loyalty', 'vip']::text[]),
  match_priorities text[] not null default '{}'
    check (match_priorities <@ array['low', 'normal', 'high', 'urgent', 'emergency']::text[]),
  time_start time,
  time_end time,
  departments text[] not null
    check (cardinality(departments) between 1 and 5
      and departments <@ array[
        'housekeeping', 'guest_services', 'event_planning', 'sales_marketing',
        'food_preparation', 'food_beverage', 'purchasing', 'accounts', 'security',
          'information_technology', 'maintenance', 'human_resources', 'spa_wellness'
      ]::text[]),
  board_name text not null check (char_length(btrim(board_name)) between 2 and 100),
  default_priority text not null
    check (default_priority in ('low', 'normal', 'high', 'urgent', 'emergency')),
  sla_minutes integer not null check (sla_minutes between 1 and 10080),
  off_hours_start time,
  off_hours_end time,
  off_hours_message text check (off_hours_message is null or char_length(off_hours_message) <= 500),
  approval_required boolean not null default false,
  fallback boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 100 check (sort_order between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, name),
  check ((time_start is null) = (time_end is null)),
  check ((off_hours_start is null) = (off_hours_end is null)),
  check (not fallback or (cardinality(categories) = 0 and cardinality(sub_categories) = 0 and cardinality(keywords) = 0))
);

alter table public.service_requests
  add constraint service_requests_routing_rule_fk
  foreign key (routing_rule_id) references public.service_request_routing_rules(id) on delete set null;

alter table public.service_request_routing_rules enable row level security;
revoke all on public.service_request_routing_rules from anon, authenticated;
grant select on public.service_request_routing_rules to authenticated;

create policy "Hotel administrators can view request routing rules"
  on public.service_request_routing_rules for select to authenticated
  using (public.is_general_manager(hotel_id));

create or replace function public.seed_service_request_routing_rules(target_hotel_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.service_request_routing_rules (
    hotel_id, name, categories, sub_categories, keywords, guest_tiers,
    match_priorities, departments, board_name, default_priority, sla_minutes,
    approval_required, fallback, sort_order
  )
  values
    (target_hotel_id, 'Emergency medical and security', array['help'], array['Urgent assistance', 'Medical assistance', 'Security assistance'], '{}', '{}', '{}', array['security', 'guest_services'], 'Emergency Board', 'emergency', 1, false, false, 1),
    (target_hotel_id, 'Housekeeping essentials', array['housekeeping'], '{}', '{}', '{}', '{}', array['housekeeping'], 'Housekeeping Board', 'normal', 20, false, false, 10),
    (target_hotel_id, 'Laundry and dry cleaning', array['laundry'], '{}', '{}', '{}', '{}', array['housekeeping'], 'Laundry Board', 'normal', 60, false, false, 15),
    (target_hotel_id, 'Wi-Fi and network support', array['maintenance'], '{}', array['wi-fi', 'wifi', 'network', 'internet'], '{}', '{}', array['information_technology', 'maintenance'], 'Maintenance Board', 'normal', 30, false, false, 20),
    (target_hotel_id, 'Urgent engineering repairs', array['maintenance'], '{}', array['air conditioning', 'air conditioner', 'no ac', 'hot water', 'no water', 'water outage', 'door lock', 'lock broken'], '{}', '{}', array['maintenance'], 'Maintenance Board', 'urgent', 15, false, false, 21),
    (target_hotel_id, 'Engineering repairs', array['maintenance'], '{}', '{}', '{}', '{}', array['maintenance'], 'Maintenance Board', 'high', 30, false, false, 22),
    (target_hotel_id, 'Restaurant and bar reservations', array['dining'], array['Restaurant table reservation', 'Bar reservation'], '{}', '{}', '{}', array['food_beverage'], 'Reservations Board', 'normal', 15, false, false, 30),
    (target_hotel_id, 'Room service and dining orders', array['dining'], array['Room service order', 'Breakfast in bed', 'Packed meal'], '{}', '{}', '{}', array['food_preparation', 'food_beverage'], 'Kitchen Display / F&B Board', 'normal', 40, false, false, 31),
    (target_hotel_id, 'Spa and wellness bookings', array['spa'], '{}', '{}', '{}', '{}', array['spa_wellness'], 'Spa Scheduling Board', 'normal', 15, false, false, 40),
    (target_hotel_id, 'Front desk and stay changes', array['stay', 'front-desk'], array['Request late checkout', 'Extend my stay'], '{}', '{}', '{}', array['guest_services'], 'Front Desk Board', 'normal', 10, true, false, 50),
    (target_hotel_id, 'Front desk services', array['stay', 'front-desk'], '{}', '{}', '{}', '{}', array['guest_services'], 'Front Desk Board', 'normal', 10, false, false, 51),
    (target_hotel_id, 'Concierge and transport', array['concierge'], '{}', '{}', '{}', '{}', array['guest_services'], 'Concierge Board', 'normal', 20, false, false, 60),
    (target_hotel_id, 'Events and meetings', array['events'], '{}', '{}', '{}', '{}', array['event_planning'], 'Events Board', 'normal', 240, false, false, 70),
    (target_hotel_id, 'Billing disputes', array['billing'], array['Dispute a charge'], '{}', '{}', '{}', array['accounts', 'guest_services'], 'Billing Board', 'high', 120, false, false, 80),
    (target_hotel_id, 'Guest complaints', array['feedback'], array['Report an issue', 'Request a manager callback'], '{}', '{}', '{}', array['guest_services'], 'Manager Board', 'high', 15, false, false, 90),
    (target_hotel_id, 'VIP arrangements', array['special-requests'], '{}', '{}', array['vip'], '{}', array['guest_services', 'housekeeping'], 'Front Desk Board', 'high', 30, false, false, 99),
    (target_hotel_id, 'Accessibility and special arrangements', array['special-requests'], array['Accessibility request', 'Quiet room', 'Higher floor', 'Adjoining rooms'], '{}', '{}', '{}', array['guest_services', 'housekeeping'], 'Front Desk Board', 'high', 30, false, false, 100),
    (target_hotel_id, 'Special occasions and celebrations', array['special-requests'], array['Room decorations', 'Flowers or gifts', 'In-room celebration'], '{}', '{}', '{}', array['housekeeping', 'food_beverage', 'guest_services'], 'Front Desk Board', 'normal', 60, false, false, 101),
    (target_hotel_id, 'Guest Services fallback queue', '{}', '{}', '{}', '{}', '{}', array['guest_services'], 'Manager Fallback Queue', 'normal', 60, false, true, 10000)
  on conflict (hotel_id, name) do nothing;
$$;

create or replace function public.seed_new_hotel_request_routing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_service_request_routing_rules(new.id);
  return new;
end;
$$;

create trigger hotels_seed_request_routing_rules
  after insert on public.hotels
  for each row execute function public.seed_new_hotel_request_routing();

revoke all on function public.seed_service_request_routing_rules(uuid) from public, anon, authenticated;
revoke all on function public.seed_new_hotel_request_routing() from public, anon, authenticated;

select public.seed_service_request_routing_rules(id) from public.hotels;

create or replace function public.replace_service_request_routing_rules(
  target_hotel_id uuid,
  rule_payload jsonb
)
returns setof public.service_request_routing_rules
language plpgsql
security definer
set search_path = ''
as $$
declare
  rule jsonb;
begin
  if auth.role() is distinct from 'service_role'
    and not public.is_general_manager(target_hotel_id) then
    raise exception 'Only a hotel administrator can update request routing rules.';
  end if;
  if jsonb_typeof(rule_payload) is distinct from 'array'
    or jsonb_array_length(rule_payload) not between 1 and 100 then
    raise exception 'Provide between one and 100 routing rules.';
  end if;

  delete from public.service_request_routing_rules
  where hotel_id = target_hotel_id;

  for rule in select value from jsonb_array_elements(rule_payload) loop
    insert into public.service_request_routing_rules (
      hotel_id, name, categories, sub_categories, keywords, room_type_ids,
      guest_tiers, match_priorities, time_start, time_end, departments,
      board_name, default_priority, sla_minutes, off_hours_start, off_hours_end,
      off_hours_message, approval_required, fallback, active, sort_order
    )
    values (
      target_hotel_id,
      rule ->> 'name',
      coalesce(array(select jsonb_array_elements_text(rule -> 'categories')), '{}'),
      coalesce(array(select jsonb_array_elements_text(rule -> 'sub_categories')), '{}'),
      coalesce(array(select lower(btrim(entry.value)) from jsonb_array_elements_text(rule -> 'keywords') as entry(value)), '{}'),
      coalesce(array(select jsonb_array_elements_text(rule -> 'room_type_ids'))::uuid[], '{}'),
      coalesce(array(select jsonb_array_elements_text(rule -> 'guest_tiers')), '{}'),
      coalesce(array(select jsonb_array_elements_text(rule -> 'match_priorities')), '{}'),
      nullif(rule ->> 'time_start', '')::time,
      nullif(rule ->> 'time_end', '')::time,
      coalesce(array(select jsonb_array_elements_text(rule -> 'departments')), '{}'),
      rule ->> 'board_name',
      rule ->> 'default_priority',
      (rule ->> 'sla_minutes')::integer,
      nullif(rule ->> 'off_hours_start', '')::time,
      nullif(rule ->> 'off_hours_end', '')::time,
      nullif(rule ->> 'off_hours_message', ''),
      coalesce((rule ->> 'approval_required')::boolean, false),
      coalesce((rule ->> 'fallback')::boolean, false),
      coalesce((rule ->> 'active')::boolean, true),
      coalesce((rule ->> 'sort_order')::integer, 100)
    );
  end loop;

  return query
    select * from public.service_request_routing_rules
    where hotel_id = target_hotel_id
    order by sort_order, name;
end;
$$;

revoke all on function public.replace_service_request_routing_rules(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.replace_service_request_routing_rules(uuid, jsonb) to service_role;

create or replace function public.route_guest_service_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  matching_rule public.service_request_routing_rules%rowtype;
  reservation_tier text;
  reservation_room_type uuid;
  hotel_timezone text;
  local_time time;
  request_text text;
  is_off_hours boolean;
begin
  if new.parent_request_id is not null then return new; end if;
  if new.category = 'messages' then
    new.board_name := case new.department
      when 'housekeeping' then 'Housekeeping Board'
      when 'event_planning' then 'Events Board'
      when 'food_preparation' then 'Kitchen Display / F&B Board'
      when 'food_beverage' then 'F&B Board'
      when 'accounts' then 'Billing Board'
      when 'security' then 'Emergency Board'
      when 'information_technology' then 'Maintenance Board'
      when 'maintenance' then 'Maintenance Board'
      when 'spa_wellness' then 'Spa Scheduling Board'
      else 'Front Desk Board'
    end;
    return new;
  end if;

  select reservation.guest_tier, room.room_type_id, hotel.timezone
    into reservation_tier, reservation_room_type, hotel_timezone
  from public.reservations reservation
  join public.rooms room on room.id = reservation.room_id and room.hotel_id = reservation.hotel_id
  join public.hotels hotel on hotel.id = reservation.hotel_id
  where reservation.id = new.reservation_id and reservation.hotel_id = new.hotel_id;

  local_time := now() at time zone coalesce(hotel_timezone, 'UTC');
  request_text := lower(concat_ws(' ', new.title, new.details, new.request_data ->> 'requestType'));

  select rule.* into matching_rule
  from public.service_request_routing_rules rule
  where rule.hotel_id = new.hotel_id
    and rule.active
    and not rule.fallback
    and (cardinality(rule.categories) = 0 or new.category = any(rule.categories))
    and (cardinality(rule.sub_categories) = 0 or coalesce(new.request_data ->> 'requestType', '') = any(rule.sub_categories))
    and (cardinality(rule.keywords) = 0 or exists (
      select 1 from unnest(rule.keywords) as words(keyword)
      where position(words.keyword in request_text) > 0
    ))
    and (cardinality(rule.room_type_ids) = 0 or reservation_room_type = any(rule.room_type_ids))
    and (cardinality(rule.guest_tiers) = 0 or reservation_tier = any(rule.guest_tiers))
    and (cardinality(rule.match_priorities) = 0 or new.priority = any(rule.match_priorities))
    and ((rule.time_start is null and rule.time_end is null)
      or (rule.time_start <= rule.time_end and local_time between rule.time_start and rule.time_end)
      or (rule.time_start > rule.time_end and (local_time >= rule.time_start or local_time <= rule.time_end)))
  order by rule.sort_order, rule.name
  limit 1;

  if matching_rule.id is null then
    select rule.* into matching_rule
    from public.service_request_routing_rules rule
    where rule.hotel_id = new.hotel_id and rule.fallback and rule.active
    order by rule.sort_order
    limit 1;
  end if;

  if matching_rule.id is null then
    raise exception 'No active request routing rule or fallback queue is configured for this hotel.';
  end if;

  new.routing_rule_id := matching_rule.id;
  new.department := matching_rule.departments[1];
  new.board_name := matching_rule.board_name;
  new.approval_required := matching_rule.approval_required;
  if new.priority = 'normal' or matching_rule.default_priority = 'emergency' then
    new.priority := matching_rule.default_priority;
  end if;
  new.sla_due_at := now() + make_interval(mins => matching_rule.sla_minutes);

  if matching_rule.off_hours_start is not null then
    is_off_hours := case
      when matching_rule.off_hours_start <= matching_rule.off_hours_end
        then local_time < matching_rule.off_hours_start or local_time > matching_rule.off_hours_end
      else local_time >= matching_rule.off_hours_start or local_time < matching_rule.off_hours_end
    end;
    if is_off_hours and matching_rule.off_hours_message is not null then
      new.guest_routing_message := matching_rule.off_hours_message;
    end if;
  end if;

  if matching_rule.fallback then
    new.guest_routing_message := coalesce(
      new.guest_routing_message,
      'Your request has been sent to the hotel’s Guest Services team for routing.'
    );
  elsif matching_rule.approval_required then
    new.guest_routing_message := coalesce(
      new.guest_routing_message,
      'This request needs hotel approval. The appropriate team will follow up with you.'
    );
  end if;

  return new;
end;
$$;
revoke all on function public.route_guest_service_request() from public, anon, authenticated;

create trigger service_requests_route_guest_request
  before insert on public.service_requests
  for each row execute function public.route_guest_service_request();

create or replace function public.create_linked_service_request_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_department text;
begin
  if new.parent_request_id is not null then return new; end if;

  for target_department in
    select unnest(rule.departments[2:cardinality(rule.departments)])
    from public.service_request_routing_rules rule
    where rule.id = new.routing_rule_id
  loop
    insert into public.service_requests (
      hotel_id, reservation_id, guest_id, department, title, details, status,
      assigned_to, request_data, attachment_paths, priority, category, items,
      requested_for, requested_for_asap, parent_request_id, routing_rule_id,
      board_name, guest_routing_message, approval_required, last_actor_id, sla_due_at
    )
    values (
      new.hotel_id, new.reservation_id, new.guest_id, target_department,
      new.title, new.details, 'new', null, new.request_data, new.attachment_paths,
      new.priority, new.category, new.items, new.requested_for, new.requested_for_asap,
      new.id, new.routing_rule_id,
      case target_department
        when 'housekeeping' then 'Housekeeping Board'
        when 'food_preparation' then 'Kitchen Display / F&B Board'
        when 'food_beverage' then 'F&B Board'
        when 'guest_services' then 'Front Desk Board'
        when 'accounts' then 'Billing Board'
        when 'maintenance' then 'Maintenance Board'
        when 'information_technology' then 'Maintenance Board'
        when 'spa_wellness' then 'Spa Scheduling Board'
        when 'security' then 'Emergency Board'
        when 'event_planning' then 'Events Board'
        else new.board_name
      end,
      new.guest_routing_message, new.approval_required, new.last_actor_id, new.sla_due_at
    );
  end loop;

  return new;
end;
$$;
revoke all on function public.create_linked_service_request_tasks() from public, anon, authenticated;

create trigger service_requests_create_linked_department_tasks
  after insert on public.service_requests
  for each row execute function public.create_linked_service_request_tasks();

create or replace function public.sync_linked_service_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  root_id uuid;
  root_status public.service_request_status;
  next_status public.service_request_status;
begin
  if new.parent_request_id is null
    and new.status = 'cancelled'
    and old.status is distinct from new.status then
    update public.service_requests
    set status = 'cancelled',
        last_actor_id = new.last_actor_id
    where parent_request_id = new.id
      and status not in ('completed', 'cancelled');
    return new;
  end if;

  root_id := coalesce(new.parent_request_id, new.id);
  select request.status into root_status
  from public.service_requests request
  where request.id = root_id;

  if root_status is null or root_status = 'cancelled' then return new; end if;

  if exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'in_progress'
  ) then
    next_status := 'in_progress';
  elsif exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'accepted'
  ) then
    next_status := 'accepted';
  elsif exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'new'
  ) then
    if root_status = 'completed' then
      next_status := 'in_progress';
    else
      return new;
    end if;
  elsif not exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status not in ('completed', 'cancelled')
  ) then
    next_status := 'completed';
  else
    return new;
  end if;

  if root_status is distinct from next_status then
    update public.service_requests
    set status = next_status,
        completed_at = case when next_status = 'completed' then coalesce(completed_at, now()) else null end,
        closed_at = case when next_status = 'completed' then coalesce(closed_at, now()) else null end,
        last_actor_id = new.last_actor_id
    where id = root_id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_linked_service_request_status() from public, anon, authenticated;

create trigger service_requests_sync_linked_status
  after update of status on public.service_requests
  for each row execute function public.sync_linked_service_request_status();

create policy "Guest request owners and assigned staff can view routed request rows"
  on public.service_requests as restrictive for select to authenticated using (
    parent_request_id is null
    or public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, department, 'requests.view')
  );
