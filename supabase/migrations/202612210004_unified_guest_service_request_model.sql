alter table public.service_requests
  add column if not exists reference_number text,
  add column if not exists booking_id uuid generated always as (reservation_id) stored,
  add column if not exists property_id uuid generated always as (hotel_id) stored,
  add column if not exists room_number text,
  add column if not exists sub_category text generated always as (request_data ->> 'requestType') stored,
  add column if not exists items jsonb not null default '[]'::jsonb,
  add column if not exists requested_for timestamptz,
  add column if not exists requested_for_asap boolean not null default true,
  add column if not exists acknowledged_at timestamptz,
  add column if not exists started_at timestamptz,
  add column if not exists closed_at timestamptz,
  add column if not exists sla_due_at timestamptz,
  add column if not exists guest_rating smallint,
  add column if not exists guest_feedback text,
  add column if not exists charge_amount numeric(12, 2),
  add column if not exists charge_currency char(3),
  add column if not exists charge_posted_to_folio boolean not null default false,
  add column if not exists assigned_department text generated always as (department) stored,
  add column if not exists assigned_employee_id uuid generated always as (assigned_to) stored,
  add column if not exists last_actor_id uuid references public.profiles(id) on delete set null;

create or replace function public.valid_service_request_items(items jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  item jsonb;
begin
  if jsonb_typeof(items) is distinct from 'array' then return false; end if;
  if jsonb_array_length(items) > 20 then return false; end if;

  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item -> 'name') is distinct from 'string'
      or char_length(btrim(item ->> 'name')) not between 1 and 120
      or jsonb_typeof(item -> 'quantity') is distinct from 'number'
      or (item ->> 'quantity') !~ '^[1-9][0-9]?$' then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

create unique index if not exists service_requests_reference_number_uidx
  on public.service_requests (hotel_id, reference_number)
  where reference_number is not null;

alter table public.service_requests
  drop constraint if exists service_requests_priority_check,
  add constraint service_requests_items_array_check
    check (public.valid_service_request_items(items)),
  add constraint service_requests_priority_check
    check (priority in ('low', 'normal', 'high', 'urgent', 'emergency')),
  add constraint service_requests_requested_for_check
    check ((requested_for_asap and requested_for is null) or (not requested_for_asap and requested_for is not null)),
  add constraint service_requests_guest_rating_check
    check (guest_rating is null or guest_rating between 1 and 5),
  add constraint service_requests_charge_amount_check
    check (charge_amount is null or charge_amount >= 0),
  add constraint service_requests_charge_posted_check
    check (not charge_posted_to_folio or charge_amount is not null),
  add constraint service_requests_guest_feedback_length_check
    check (guest_feedback is null or char_length(guest_feedback) <= 1000),
  add constraint service_requests_charge_currency_check
    check (charge_currency is null or charge_currency ~ '^[A-Z]{3}$');

create table public.service_request_reference_counters (
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  request_date date not null,
  category text not null,
  last_number integer not null check (last_number > 0),
  primary key (hotel_id, request_date, category)
);

revoke all on public.service_request_reference_counters from anon, authenticated;

with numbered_requests as (
  select
    request.id,
    request.hotel_id,
    request.category,
    (request.created_at at time zone coalesce(hotel.timezone, 'UTC'))::date as request_date,
    case request.category
      when 'housekeeping' then 'HK'
      when 'maintenance' then 'MT'
      when 'dining' then 'DN'
      when 'spa' then 'SP'
      when 'concierge' then 'CN'
      when 'front-desk' then 'FD'
      when 'laundry' then 'LD'
      when 'special-requests' then 'SR'
      when 'events' then 'EV'
      when 'billing' then 'BL'
      when 'feedback' then 'FB'
      when 'notifications' then 'NT'
      when 'profile' then 'PF'
      when 'help' then 'EM'
      when 'messages' then 'MS'
      else 'GS'
    end as category_prefix,
    row_number() over (
      partition by request.hotel_id, request.category, (request.created_at at time zone coalesce(hotel.timezone, 'UTC'))::date
      order by request.created_at, request.id
    ) as sequence_number
  from public.service_requests request
  join public.hotels hotel on hotel.id = request.hotel_id
)
update public.service_requests request
set reference_number = numbered.category_prefix || '-' || to_char(numbered.request_date, 'YYYYMMDD') || '-' || lpad(numbered.sequence_number::text, greatest(4, char_length(numbered.sequence_number::text)), '0')
from numbered_requests numbered
where request.id = numbered.id
  and request.reference_number is null;

with numbered_requests as (
  select
    request.hotel_id,
    request.category,
    (request.created_at at time zone coalesce(hotel.timezone, 'UTC'))::date as request_date,
    row_number() over (
      partition by request.hotel_id, request.category, (request.created_at at time zone coalesce(hotel.timezone, 'UTC'))::date
      order by request.created_at, request.id
    ) as sequence_number
  from public.service_requests request
  join public.hotels hotel on hotel.id = request.hotel_id
)
insert into public.service_request_reference_counters (hotel_id, request_date, category, last_number)
select hotel_id, request_date, category, max(sequence_number)::integer
from numbered_requests
group by hotel_id, request_date, category
on conflict (hotel_id, request_date, category)
do update set last_number = greatest(
  public.service_request_reference_counters.last_number,
  excluded.last_number
);

update public.service_requests
set room_number = room.room_number
from public.reservations reservation
join public.rooms room on room.id = reservation.room_id and room.hotel_id = reservation.hotel_id
where reservation.id = service_requests.reservation_id
  and reservation.hotel_id = service_requests.hotel_id
  and service_requests.room_number is null;

create table public.service_request_sla_policies (
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  priority text not null check (priority in ('low', 'normal', 'high', 'urgent', 'emergency')),
  target_minutes integer not null check (target_minutes between 1 and 10080),
  primary key (hotel_id, priority)
);

revoke all on public.service_request_sla_policies from anon, authenticated;

insert into public.service_request_sla_policies (hotel_id, priority, target_minutes)
select hotel.id, policy.priority, policy.target_minutes
from public.hotels hotel
cross join (values
  ('low', 480),
  ('normal', 240),
  ('high', 60),
  ('urgent', 15),
  ('emergency', 5)
) as policy(priority, target_minutes)
on conflict (hotel_id, priority) do nothing;

update public.service_requests request
set sla_due_at = request.created_at + make_interval(mins => policy.target_minutes)
from public.service_request_sla_policies policy
where policy.hotel_id = request.hotel_id
  and policy.priority = request.priority
  and request.sla_due_at is null;

update public.service_requests
set acknowledged_at = coalesce(acknowledged_at, updated_at)
where status in ('accepted', 'in_progress', 'completed');

update public.service_requests
set started_at = coalesce(started_at, updated_at)
where status in ('in_progress', 'completed');

update public.service_requests
set closed_at = coalesce(closed_at, completed_at, updated_at)
where status in ('completed', 'cancelled');

create or replace function public.seed_service_request_sla_policies()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.service_request_sla_policies (hotel_id, priority, target_minutes)
  values
    (new.id, 'low', 480),
    (new.id, 'normal', 240),
    (new.id, 'high', 60),
    (new.id, 'urgent', 15),
    (new.id, 'emergency', 5)
  on conflict (hotel_id, priority) do nothing;
  return new;
end;
$$;

create trigger hotels_seed_service_request_sla
  after insert on public.hotels
  for each row execute function public.seed_service_request_sla_policies();

create or replace function public.prepare_unified_service_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hotel_timezone text;
  local_request_date date;
  next_reference integer;
  category_prefix text;
  target_minutes integer;
begin
  new.last_actor_id := coalesce(auth.uid(), new.last_actor_id, new.guest_id);

  if tg_op = 'INSERT' then
    select hotel.timezone into hotel_timezone
    from public.hotels hotel
    where hotel.id = new.hotel_id;

    local_request_date := (now() at time zone coalesce(hotel_timezone, 'UTC'))::date;
    category_prefix := case new.category
      when 'housekeeping' then 'HK'
      when 'maintenance' then 'MT'
      when 'dining' then 'DN'
      when 'spa' then 'SP'
      when 'concierge' then 'CN'
      when 'front-desk' then 'FD'
      when 'laundry' then 'LD'
      when 'special-requests' then 'SR'
      when 'events' then 'EV'
      when 'billing' then 'BL'
      when 'feedback' then 'FB'
      when 'notifications' then 'NT'
      when 'profile' then 'PF'
      when 'help' then 'EM'
      when 'messages' then 'MS'
      else 'GS'
    end;

    if new.reference_number is null then
      insert into public.service_request_reference_counters (hotel_id, request_date, category, last_number)
      values (new.hotel_id, local_request_date, new.category, 1)
      on conflict (hotel_id, request_date, category)
      do update set last_number = public.service_request_reference_counters.last_number + 1
      returning last_number into next_reference;

      new.reference_number := category_prefix || '-' || to_char(local_request_date, 'YYYYMMDD') || '-' || lpad(next_reference::text, greatest(4, char_length(next_reference::text)), '0');
    end if;

    select room.room_number into new.room_number
    from public.reservations reservation
    join public.rooms room on room.id = reservation.room_id and room.hotel_id = reservation.hotel_id
    where reservation.id = new.reservation_id and reservation.hotel_id = new.hotel_id;

    select policy.target_minutes into target_minutes
    from public.service_request_sla_policies policy
    where policy.hotel_id = new.hotel_id and policy.priority = new.priority;

    if new.sla_due_at is null and target_minutes is not null then
      new.sla_due_at := now() + make_interval(mins => target_minutes);
    end if;

  else
    if new.status is distinct from old.status then
      if new.status = 'accepted' and new.acknowledged_at is null then
        new.acknowledged_at := now();
      elsif new.status = 'in_progress' then
        new.acknowledged_at := coalesce(new.acknowledged_at, now());
        new.started_at := coalesce(new.started_at, now());
      elsif new.status = 'completed' then
        new.acknowledged_at := coalesce(new.acknowledged_at, now());
        new.started_at := coalesce(new.started_at, now());
        new.completed_at := coalesce(new.completed_at, now());
        new.closed_at := coalesce(new.closed_at, now());
      elsif new.status = 'cancelled' then
        new.closed_at := coalesce(new.closed_at, now());
      end if;
    end if;
  end if;

  if new.charge_amount is not null and new.charge_currency is null then
    select hotel.currency into new.charge_currency
    from public.hotels hotel
    where hotel.id = new.hotel_id;
  end if;

  return new;
end;
$$;

create trigger service_requests_prepare_unified
  before insert or update on public.service_requests
  for each row execute function public.prepare_unified_service_request();

create table public.service_request_internal_notes (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references public.service_requests(id) on delete cascade,
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index service_request_internal_notes_request_idx
  on public.service_request_internal_notes (service_request_id, created_at);

alter table public.service_request_internal_notes enable row level security;
revoke all on public.service_request_internal_notes from anon, authenticated;
grant select, insert on public.service_request_internal_notes to authenticated;

create policy "Assigned hotel teams can read internal service request notes"
  on public.service_request_internal_notes for select to authenticated
  using (
    exists (
      select 1
      from public.service_requests request
      where request.id = service_request_id
        and request.hotel_id = public.service_request_internal_notes.hotel_id
        and public.has_department_permission(request.hotel_id, request.department, 'requests.view')
    )
  );

create policy "Assigned hotel teams can add internal service request notes"
  on public.service_request_internal_notes for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.service_requests request
      where request.id = service_request_id
        and request.hotel_id = public.service_request_internal_notes.hotel_id
        and public.has_department_permission(request.hotel_id, request.department, 'requests.manage')
    )
  );

create table public.service_request_audit_log (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references public.service_requests(id) on delete cascade,
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('created', 'status_changed', 'reassigned', 'edited')),
  changes jsonb not null default '{}'::jsonb check (jsonb_typeof(changes) = 'object'),
  created_at timestamptz not null default now()
);

create index service_request_audit_log_request_idx
  on public.service_request_audit_log (service_request_id, created_at);

alter table public.service_request_audit_log enable row level security;
revoke all on public.service_request_audit_log from anon, authenticated;
grant select on public.service_request_audit_log to authenticated;

create policy "Assigned hotel teams can view service request audit history"
  on public.service_request_audit_log for select to authenticated
  using (
    exists (
      select 1
      from public.service_requests request
      where request.id = service_request_id
        and request.hotel_id = public.service_request_audit_log.hotel_id
        and public.has_department_permission(request.hotel_id, request.department, 'requests.view')
    )
  );

create or replace function public.audit_unified_service_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_record jsonb;
  new_record jsonb;
  changes jsonb := '{}'::jsonb;
  field_name text;
  action_name text;
begin
  if tg_op = 'INSERT' then
    new_record := to_jsonb(new);
    action_name := 'created';
    changes := jsonb_build_object('status', jsonb_build_object('to', new.status));
  else
    old_record := to_jsonb(old);
    new_record := to_jsonb(new);
    for field_name in
      select key from jsonb_each(new_record)
      union
      select key from jsonb_each(old_record)
    loop
      if old_record -> field_name is distinct from new_record -> field_name
        and field_name not in ('updated_at', 'last_actor_id') then
        changes := changes || jsonb_build_object(
          field_name,
          jsonb_build_object('from', old_record -> field_name, 'to', new_record -> field_name)
        );
      end if;
    end loop;

    if changes = '{}'::jsonb then return new; end if;
    action_name := case
      when old.status is distinct from new.status then 'status_changed'
      when old.assigned_to is distinct from new.assigned_to or old.department is distinct from new.department then 'reassigned'
      else 'edited'
    end;
  end if;

  insert into public.service_request_audit_log (service_request_id, hotel_id, actor_id, action, changes)
  values (
    new.id,
    new.hotel_id,
    coalesce(auth.uid(), new.last_actor_id, new.guest_id),
    action_name,
    changes
  );

  return new;
end;
$$;

create trigger service_requests_unified_audit
  after insert or update on public.service_requests
  for each row execute function public.audit_unified_service_request();

create or replace function public.reject_service_request_note_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Internal service request notes are append-only.';
end;
$$;

create trigger service_request_internal_notes_immutable
  before update or delete on public.service_request_internal_notes
  for each row execute function public.reject_service_request_note_mutation();
