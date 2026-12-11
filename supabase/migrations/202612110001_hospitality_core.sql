create extension if not exists btree_gist with schema extensions;

create type public.hotel_role as enum (
  'owner', 'manager', 'supervisor', 'front_desk', 'housekeeping',
  'kitchen', 'bar', 'maintenance', 'hr', 'finance', 'guest'
);

create type public.reservation_status as enum (
  'pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show'
);

create type public.service_request_status as enum (
  'new', 'accepted', 'in_progress', 'completed', 'cancelled'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  phone text,
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.hotels (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  address text not null,
  city text not null,
  country text not null,
  timezone text not null default 'UTC',
  currency char(3) not null default 'NGN',
  phone text,
  email text,
  website_url text,
  logo_path text,
  published boolean not null default false,
  check_in_time time not null default '15:00',
  check_out_time time not null default '11:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.hotel_members (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.hotel_role not null,
  department text,
  active boolean not null default true,
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  unique (hotel_id, user_id)
);

create or replace function public.validate_hotel_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names tz where tz.name = new.timezone) then
    raise exception 'Unknown hotel timezone: %', new.timezone;
  end if;
  return new;
end;
$$;

create trigger hotels_validate_timezone
  before insert or update of timezone on public.hotels
  for each row execute function public.validate_hotel_timezone();

create table public.room_types (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null,
  description text not null default '',
  max_guests smallint not null default 2 check (max_guests between 1 and 20),
  base_rate numeric(12,2) not null check (base_rate >= 0),
  currency char(3) not null default 'NGN',
  amenities text[] not null default '{}',
  image_paths text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, id),
  unique (hotel_id, name)
);

create table public.amenities (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null,
  category text not null default 'general',
  unique (hotel_id, name),
  unique (hotel_id, id)
);

create table public.room_type_amenities (
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  amenity_id uuid not null references public.amenities(id) on delete cascade,
  primary key (room_type_id, amenity_id),
  foreign key (hotel_id, room_type_id) references public.room_types(hotel_id, id) on delete cascade,
  foreign key (hotel_id, amenity_id) references public.amenities(hotel_id, id) on delete cascade
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_type_id uuid not null,
  room_number text not null,
  floor_label text,
  status text not null default 'available' check (status in ('available', 'occupied', 'dirty', 'cleaning', 'maintenance', 'out_of_service')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, id),
  unique (hotel_id, room_number),
  foreign key (hotel_id, room_type_id) references public.room_types(hotel_id, id) on delete restrict
);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete restrict,
  room_id uuid not null,
  guest_id uuid references public.profiles(id) on delete set null,
  confirmation_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  status public.reservation_status not null default 'pending',
  guest_name text not null check (char_length(btrim(guest_name)) between 1 and 160),
  guest_email text,
  guest_phone text,
  check_in date not null,
  check_out date not null,
  hotel_timezone text not null default 'UTC',
  checkout_time time not null default '11:00',
  adults smallint not null default 1 check (adults between 1 and 20),
  children smallint not null default 0 check (children between 0 and 20),
  currency char(3) not null default 'NGN',
  total_amount numeric(12,2) not null check (total_amount >= 0),
  source text not null default 'direct' check (source in ('direct', 'airbnb', 'booking_com', 'phone', 'walk_in', 'email', 'agent', 'other')),
  external_reference text,
  special_requests text,
  created_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in),
  unique (hotel_id, id),
  foreign key (hotel_id, room_id) references public.rooms(hotel_id, id) on delete restrict,
  foreign key (hotel_id, created_by) references public.hotel_members(hotel_id, user_id) on delete restrict,
  foreign key (hotel_id, approved_by) references public.hotel_members(hotel_id, user_id) on delete restrict,
  exclude using gist (
    room_id with =,
    daterange(check_in, check_out, '[)') with &&
  ) where (status in ('pending', 'confirmed', 'checked_in'))
);

create index reservations_hotel_dates_idx on public.reservations (hotel_id, check_in, check_out);
create index reservations_guest_idx on public.reservations (guest_id, check_in desc);
create index reservations_status_idx on public.reservations (hotel_id, status, check_in);
create unique index reservations_external_reference_idx
  on public.reservations (hotel_id, source, external_reference)
  where external_reference is not null;

create or replace function public.stamp_reservation_stay_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select h.timezone, h.check_out_time
  into new.hotel_timezone, new.checkout_time
  from public.hotels h
  where h.id = new.hotel_id;
  return new;
end;
$$;

create trigger reservations_stamp_stay_settings
  before insert or update of hotel_id on public.reservations
  for each row execute function public.stamp_reservation_stay_settings();

create or replace function public.guard_reservation_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = old.status then return new; end if;

  if not (
    (old.status = 'pending' and new.status in ('confirmed', 'cancelled'))
    or (old.status = 'confirmed' and new.status in ('checked_in', 'cancelled', 'no_show'))
    or (old.status = 'checked_in' and new.status = 'checked_out')
  ) then
    raise exception 'Invalid reservation status transition: % -> %', old.status, new.status;
  end if;

  if new.status = 'confirmed' then
    new.approved_by = auth.uid();
    new.approved_at = now();
  elsif new.status = 'checked_in' then
    new.checked_in_at = now();
  elsif new.status = 'checked_out' then
    new.checked_out_at = now();
  elsif new.status = 'cancelled' then
    new.cancelled_at = now();
  end if;
  return new;
end;
$$;

create trigger reservations_status_transition
  before update of status on public.reservations
  for each row execute function public.guard_reservation_status_transition();

create table public.nightly_rates (
  id uuid primary key default gen_random_uuid(),
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  stay_date date not null,
  amount numeric(12,2) not null check (amount >= 0),
  minimum_nights smallint not null default 1 check (minimum_nights between 1 and 365),
  closed_to_arrival boolean not null default false,
  closed_to_departure boolean not null default false,
  inventory_limit smallint check (inventory_limit is null or inventory_limit >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_type_id, stay_date)
);

create table public.reservation_guests (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  full_name text not null,
  email text,
  age_group text not null default 'adult' check (age_group in ('adult', 'child', 'infant')),
  created_at timestamptz not null default now()
);

create table public.reservation_messages (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  visible_to_guest boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.hotel_reviews (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  reservation_id uuid not null unique references public.reservations(id) on delete cascade,
  guest_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  title text,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected')),
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (hotel_id, reservation_id) references public.reservations(hotel_id, id) on delete cascade
);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  guest_id uuid not null references public.profiles(id) on delete cascade,
  department public.hotel_role not null check (department in ('front_desk', 'housekeeping', 'kitchen', 'bar', 'maintenance')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  details text not null default '',
  status public.service_request_status not null default 'new',
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (hotel_id, reservation_id) references public.reservations(hotel_id, id) on delete cascade,
  foreign key (hotel_id, assigned_to) references public.hotel_members(hotel_id, user_id) on delete restrict
);

create index service_requests_hotel_status_idx on public.service_requests (hotel_id, status, created_at desc);
create index service_requests_reservation_idx on public.service_requests (reservation_id, created_at desc);

create table public.service_request_messages (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references public.service_requests(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now()
);

create table public.housekeeping_tasks (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete set null,
  task_type text not null check (task_type in ('turnover', 'stayover', 'inspection', 'deep_clean', 'maintenance')),
  status text not null default 'queued' check (status in ('queued', 'assigned', 'in_progress', 'completed', 'blocked')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  due_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (hotel_id, room_id) references public.rooms(hotel_id, id) on delete cascade,
  foreign key (hotel_id, assigned_to) references public.hotel_members(hotel_id, user_id) on delete restrict
);

create table public.guest_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  reservation_id uuid references public.reservations(id) on delete cascade,
  notification_type text not null,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 160),
  email text,
  phone text,
  source text not null default 'other',
  stage text not null default 'new' check (stage in ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost')),
  interest text,
  estimated_value numeric(12,2) not null default 0 check (estimated_value >= 0),
  currency char(3) not null default 'NGN',
  assigned_to uuid references public.profiles(id) on delete set null,
  consent_status text not null default 'unknown' check (consent_status in ('unknown', 'opted_in', 'opted_out')),
  consent_updated_at timestamptz,
  next_follow_up_at timestamptz,
  converted_reservation_id uuid references public.reservations(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (hotel_id, assigned_to) references public.hotel_members(hotel_id, user_id) on delete restrict,
  foreign key (hotel_id, converted_reservation_id) references public.reservations(hotel_id, id) on delete restrict
);

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  activity_type text not null check (activity_type in ('note', 'call', 'email', 'meeting', 'task', 'stage_change')),
  body text not null,
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.staff_records (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_title text not null,
  employment_status text not null default 'active' check (employment_status in ('active', 'on_leave', 'suspended', 'terminated')),
  start_date date,
  compensation numeric(12,2) check (compensation is null or compensation >= 0),
  currency char(3) not null default 'NGN',
  private_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, user_id),
  foreign key (hotel_id, user_id) references public.hotel_members(hotel_id, user_id) on delete cascade
);

create table public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  department text not null,
  attendance_status text not null default 'scheduled' check (attendance_status in ('scheduled', 'present', 'late', 'absent', 'completed')),
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (hotel_id, user_id) references public.hotel_members(hotel_id, user_id) on delete cascade
);

create table public.staff_documents (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_type text not null,
  storage_path text not null,
  expires_on date,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (hotel_id, user_id) references public.hotel_members(hotel_id, user_id) on delete cascade
);

create table public.staff_training (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_name text not null,
  status text not null default 'assigned' check (status in ('assigned', 'in_progress', 'completed', 'expired')),
  completed_at timestamptz,
  expires_at timestamptz,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (hotel_id, user_id) references public.hotel_members(hotel_id, user_id) on delete cascade
);

create table public.performance_reviews (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  employee_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  review_period_start date not null,
  review_period_end date not null,
  rating numeric(3,2) check (rating is null or rating between 1 and 5),
  notes text,
  created_at timestamptz not null default now(),
  check (review_period_end >= review_period_start),
  foreign key (hotel_id, employee_id) references public.hotel_members(hotel_id, user_id) on delete cascade,
  foreign key (hotel_id, reviewer_id) references public.hotel_members(hotel_id, user_id) on delete restrict
);

create table public.time_off_requests (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  foreign key (hotel_id, user_id) references public.hotel_members(hotel_id, user_id) on delete cascade
);

create table public.lead_campaigns (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null,
  channel text not null,
  consent_required boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'active', 'paused', 'completed')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  reservation_id uuid references public.reservations(id) on delete set null,
  transaction_type text not null check (transaction_type in ('charge', 'refund', 'expense', 'invoice', 'tax', 'adjustment')),
  amount numeric(12,2) not null check (amount >= 0),
  currency char(3) not null default 'NGN',
  status text not null default 'recorded' check (status in ('recorded', 'pending', 'settled', 'failed', 'refunded', 'void')),
  provider text,
  provider_reference text,
  description text not null,
  recorded_by uuid references public.profiles(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (hotel_id, reservation_id) references public.reservations(hotel_id, id) on delete restrict,
  foreign key (hotel_id, recorded_by) references public.hotel_members(hotel_id, user_id) on delete restrict
);

create table public.channel_connections (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  provider text not null check (provider in ('airbnb', 'booking_com', 'expedia', 'google_hotel_ads', 'other')),
  external_property_id text,
  status text not null default 'not_configured' check (status in ('not_configured', 'pending', 'connected', 'error', 'paused')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, provider)
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  hotel_id uuid references public.hotels(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Hotel guest')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create or replace function public.is_hotel_member(
  target_hotel_id uuid,
  allowed_roles public.hotel_role[] default null
)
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
      and (allowed_roles is null or hm.role = any(allowed_roles))
  );
$$;

create or replace function public.is_active_stay_guest(target_reservation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reservations r
    where r.id = target_reservation_id
      and r.guest_id = (select auth.uid())
      and r.status = 'checked_in'
      and (now() at time zone r.hotel_timezone) < (r.check_out + r.checkout_time)
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger hotels_updated_at before update on public.hotels for each row execute function public.set_updated_at();
create trigger room_types_updated_at before update on public.room_types for each row execute function public.set_updated_at();
create trigger rooms_updated_at before update on public.rooms for each row execute function public.set_updated_at();
create trigger reservations_updated_at before update on public.reservations for each row execute function public.set_updated_at();
create trigger nightly_rates_updated_at before update on public.nightly_rates for each row execute function public.set_updated_at();
create trigger service_requests_updated_at before update on public.service_requests for each row execute function public.set_updated_at();
create trigger leads_updated_at before update on public.leads for each row execute function public.set_updated_at();
create trigger staff_records_updated_at before update on public.staff_records for each row execute function public.set_updated_at();
create trigger channel_connections_updated_at before update on public.channel_connections for each row execute function public.set_updated_at();

create or replace function public.record_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  affected_hotel_id uuid;
begin
  row_data = case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  affected_hotel_id = nullif(row_data ->> 'hotel_id', '')::uuid;
  if affected_hotel_id is null and tg_table_name = 'hotels' then
    affected_hotel_id = nullif(row_data ->> 'id', '')::uuid;
  end if;
  insert into public.audit_events (hotel_id, actor_id, action, entity_type, entity_id)
  values (
    affected_hotel_id,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    nullif(row_data ->> 'id', '')::uuid
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger reservations_audit after insert or update or delete on public.reservations for each row execute function public.record_audit_event();
create trigger memberships_audit after insert or update or delete on public.hotel_members for each row execute function public.record_audit_event();
create trigger hotels_audit after insert or update or delete on public.hotels for each row execute function public.record_audit_event();
create trigger guest_requests_audit after insert or update or delete on public.service_requests for each row execute function public.record_audit_event();
create trigger housekeeping_audit after insert or update or delete on public.housekeeping_tasks for each row execute function public.record_audit_event();
create trigger leads_audit after insert or update or delete on public.leads for each row execute function public.record_audit_event();
create trigger staff_records_audit after insert or update or delete on public.staff_records for each row execute function public.record_audit_event();
create trigger staff_shifts_audit after insert or update or delete on public.staff_shifts for each row execute function public.record_audit_event();
create trigger time_off_audit after insert or update or delete on public.time_off_requests for each row execute function public.record_audit_event();
create trigger reviews_audit after insert or update or delete on public.hotel_reviews for each row execute function public.record_audit_event();
create trigger financial_transactions_audit after insert or update or delete on public.financial_transactions for each row execute function public.record_audit_event();
create trigger channel_connections_audit after insert or update or delete on public.channel_connections for each row execute function public.record_audit_event();

alter table public.profiles enable row level security;
alter table public.hotels enable row level security;
alter table public.hotel_members enable row level security;
alter table public.room_types enable row level security;
alter table public.amenities enable row level security;
alter table public.room_type_amenities enable row level security;
alter table public.rooms enable row level security;
alter table public.reservations enable row level security;
alter table public.nightly_rates enable row level security;
alter table public.reservation_guests enable row level security;
alter table public.reservation_messages enable row level security;
alter table public.hotel_reviews enable row level security;
alter table public.service_requests enable row level security;
alter table public.service_request_messages enable row level security;
alter table public.housekeeping_tasks enable row level security;
alter table public.guest_notifications enable row level security;
alter table public.leads enable row level security;
alter table public.lead_activities enable row level security;
alter table public.staff_records enable row level security;
alter table public.staff_shifts enable row level security;
alter table public.staff_documents enable row level security;
alter table public.staff_training enable row level security;
alter table public.performance_reviews enable row level security;
alter table public.time_off_requests enable row level security;
alter table public.lead_campaigns enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.channel_connections enable row level security;
alter table public.audit_events enable row level security;

create policy "Profiles are visible to their owner" on public.profiles
  for select to authenticated using (
    public.profiles.id = (select auth.uid())
    or exists (select 1 from public.hotel_members hm where hm.user_id = public.profiles.id and public.is_hotel_member(hm.hotel_id))
    or exists (select 1 from public.reservations r where r.guest_id = public.profiles.id and public.is_hotel_member(r.hotel_id))
  );
create policy "Users update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Published hotels are public" on public.hotels
  for select to anon, authenticated using (published or public.is_hotel_member(id));
create policy "Hotel managers manage hotel details" on public.hotels
  for update to authenticated using (public.is_hotel_member(id, array['owner', 'manager']::public.hotel_role[]))
  with check (public.is_hotel_member(id, array['owner', 'manager']::public.hotel_role[]));

create policy "Members can view their hotel team" on public.hotel_members
  for select to authenticated using (user_id = (select auth.uid()) or public.is_hotel_member(hotel_id));
create policy "Managers invite non-owner members" on public.hotel_members
  for insert to authenticated
  with check (role <> 'owner' and public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]));
create policy "Managers update non-owner membership" on public.hotel_members
  for update to authenticated
  using (role <> 'owner' and public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]))
  with check (role <> 'owner' and public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]));
create policy "Managers remove non-owner members" on public.hotel_members
  for delete to authenticated
  using (role <> 'owner' and public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]));

create policy "Active room types can be viewed publicly" on public.room_types
  for select to anon, authenticated using (
    active and exists (select 1 from public.hotels h where h.id = hotel_id and h.published)
    or public.is_hotel_member(hotel_id)
  );
create policy "Managers manage room types" on public.room_types
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[]));
create policy "Hotel amenities can be browsed" on public.amenities
  for select to anon, authenticated using (exists (select 1 from public.hotels h where h.id = hotel_id and h.published) or public.is_hotel_member(hotel_id));
create policy "Managers maintain hotel amenities" on public.amenities
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[]));
create policy "Room amenities follow room type visibility" on public.room_type_amenities
  for select to anon, authenticated using (exists (select 1 from public.room_types rt where rt.id = room_type_id));
create policy "Managers update room amenities" on public.room_type_amenities
  for all to authenticated
  using (exists (select 1 from public.room_types rt where rt.id = room_type_id and public.is_hotel_member(rt.hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[])))
  with check (exists (select 1 from public.room_types rt where rt.id = room_type_id and public.is_hotel_member(rt.hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[])));

create policy "Rooms visible to hotel staff" on public.rooms
  for select to authenticated using (public.is_hotel_member(hotel_id));
create policy "Room inventory managed by staff" on public.rooms
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk', 'housekeeping', 'maintenance']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk', 'housekeeping', 'maintenance']::public.hotel_role[]));

create policy "Guests and hotel staff can view reservations" on public.reservations
  for select to authenticated using (guest_id = (select auth.uid()) or public.is_hotel_member(hotel_id));
create policy "Authorized hotel staff manage reservations" on public.reservations
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]));
create policy "Guests and hotel staff view booking guests" on public.reservation_guests
  for select to authenticated using (exists (select 1 from public.reservations r where r.id = reservation_id and (r.guest_id = (select auth.uid()) or public.is_hotel_member(r.hotel_id))));
create policy "Authorized staff manage booking guests" on public.reservation_guests
  for all to authenticated
  using (exists (select 1 from public.reservations r where r.id = reservation_id and public.is_hotel_member(r.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])))
  with check (exists (select 1 from public.reservations r where r.id = reservation_id and public.is_hotel_member(r.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])));
create policy "Guests and hotel staff view reservation messages" on public.reservation_messages
  for select to authenticated using (exists (select 1 from public.reservations r where r.id = reservation_id and (r.guest_id = (select auth.uid()) or public.is_hotel_member(r.hotel_id)) and (visible_to_guest or public.is_hotel_member(r.hotel_id))));
create policy "Staff can create reservation messages" on public.reservation_messages
  for insert to authenticated with check (sender_id = (select auth.uid()) and exists (select 1 from public.reservations r where r.id = reservation_id and public.is_hotel_member(r.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])));
create policy "Guests can create visible reservation messages" on public.reservation_messages
  for insert to authenticated with check (sender_id = (select auth.uid()) and visible_to_guest and exists (select 1 from public.reservations r where r.id = reservation_id and r.guest_id = (select auth.uid()) and public.is_active_stay_guest(r.id)));
create policy "Published hotel reviews are public" on public.hotel_reviews
  for select to anon, authenticated using (
    (status = 'published' and exists (select 1 from public.hotels h where h.id = hotel_id and h.published))
    or public.is_hotel_member(hotel_id)
  );
create policy "Guests review completed stays" on public.hotel_reviews
  for insert to authenticated with check (
    guest_id = (select auth.uid())
    and exists (
      select 1 from public.reservations r
      where r.id = reservation_id
        and r.hotel_id = public.hotel_reviews.hotel_id
        and r.guest_id = (select auth.uid())
        and r.status = 'checked_out'
    )
  );
create policy "Managers moderate hotel reviews" on public.hotel_reviews
  for update to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]));
create policy "Rates visible for published hotels or to staff" on public.nightly_rates
  for select to anon, authenticated using (exists (select 1 from public.room_types rt join public.hotels h on h.id = rt.hotel_id where rt.id = room_type_id and (h.published or public.is_hotel_member(h.id))));
create policy "Managers maintain nightly rates" on public.nightly_rates
  for all to authenticated
  using (exists (select 1 from public.room_types rt where rt.id = room_type_id and public.is_hotel_member(rt.hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[])))
  with check (exists (select 1 from public.room_types rt where rt.id = room_type_id and public.is_hotel_member(rt.hotel_id, array['owner', 'manager', 'supervisor']::public.hotel_role[])));

create policy "Active guests view their stay requests" on public.service_requests
  for select to authenticated using (
    (guest_id = (select auth.uid()) and public.is_active_stay_guest(reservation_id))
    or public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk', 'housekeeping', 'kitchen', 'bar', 'maintenance']::public.hotel_role[])
  );
create policy "Active guests create requests for their stay" on public.service_requests
  for insert to authenticated with check (
    guest_id = (select auth.uid())
    and public.is_active_stay_guest(reservation_id)
    and exists (select 1 from public.reservations r where r.id = reservation_id and r.hotel_id = public.service_requests.hotel_id)
  );
create policy "Hotel teams manage guest requests" on public.service_requests
  for update to authenticated
  using (
    public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])
    or public.is_hotel_member(hotel_id, array[department]::public.hotel_role[])
  )
  with check (
    public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])
    or public.is_hotel_member(hotel_id, array[department]::public.hotel_role[])
  );
create policy "Guests and hotel teams view service conversations" on public.service_request_messages
  for select to authenticated using (exists (select 1 from public.service_requests sr where sr.id = service_request_id and ((sr.guest_id = (select auth.uid()) and public.is_active_stay_guest(sr.reservation_id)) or public.is_hotel_member(sr.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]) or public.is_hotel_member(sr.hotel_id, array[sr.department]::public.hotel_role[]))));
create policy "Active guests and hotel teams add service messages" on public.service_request_messages
  for insert to authenticated with check (sender_id = (select auth.uid()) and exists (select 1 from public.service_requests sr where sr.id = service_request_id and ((sr.guest_id = (select auth.uid()) and public.is_active_stay_guest(sr.reservation_id)) or public.is_hotel_member(sr.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]) or public.is_hotel_member(sr.hotel_id, array[sr.department]::public.hotel_role[]))));
create policy "Housekeeping teams manage cleaning tasks" on public.housekeeping_tasks
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'housekeeping', 'maintenance']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'housekeeping', 'maintenance']::public.hotel_role[]));
create policy "Guests view their own notifications" on public.guest_notifications
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Guests mark own notifications read" on public.guest_notifications
  for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));

create policy "Sales staff manage leads" on public.leads
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]));
create policy "Sales staff manage lead activities" on public.lead_activities
  for all to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id and public.is_hotel_member(l.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])))
  with check (exists (select 1 from public.leads l where l.id = lead_id and public.is_hotel_member(l.hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[])));

create policy "HR records are restricted to managers and HR" on public.staff_records
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]));
create policy "Managers and HR manage shifts" on public.staff_shifts
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'hr']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'hr']::public.hotel_role[]));
create policy "Employees can view their own shifts" on public.staff_shifts
  for select to authenticated using (user_id = (select auth.uid()) and public.is_hotel_member(hotel_id));
create policy "Managers and HR manage employee documents" on public.staff_documents
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]));
create policy "Managers and HR manage employee training" on public.staff_training
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]));
create policy "Managers and HR manage performance reviews" on public.performance_reviews
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]));
create policy "Staff can view and request own leave" on public.time_off_requests
  for select to authenticated using (user_id = (select auth.uid()) or public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]));
create policy "Staff can submit own leave request" on public.time_off_requests
  for insert to authenticated with check (user_id = (select auth.uid()) and public.is_hotel_member(hotel_id));
create policy "Managers and HR review leave requests" on public.time_off_requests
  for update to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'hr']::public.hotel_role[]));
create policy "Sales staff manage campaigns" on public.lead_campaigns
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'supervisor', 'front_desk']::public.hotel_role[]));

create policy "Finance records are restricted" on public.financial_transactions
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager', 'finance']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager', 'finance']::public.hotel_role[]));
create policy "Managers administer channel connections" on public.channel_connections
  for all to authenticated
  using (public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]))
  with check (public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]));
create policy "Hotel managers view audit events" on public.audit_events
  for select to authenticated using (hotel_id is not null and public.is_hotel_member(hotel_id, array['owner', 'manager']::public.hotel_role[]));

insert into storage.buckets (id, name, public)
values ('hotel-public-media', 'hotel-public-media', true), ('hotel-private-documents', 'hotel-private-documents', false)
on conflict (id) do nothing;

create policy "Hotel media is publicly readable" on storage.objects
  for select to anon, authenticated using (bucket_id = 'hotel-public-media');
create policy "Hotel teams upload public media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hotel-public-media'
    and public.is_hotel_member((storage.foldername(name))[1]::uuid, array['owner', 'manager', 'supervisor']::public.hotel_role[])
  );
create policy "Hotel teams update public media" on storage.objects
  for update to authenticated
  using (bucket_id = 'hotel-public-media' and public.is_hotel_member((storage.foldername(name))[1]::uuid, array['owner', 'manager', 'supervisor']::public.hotel_role[]))
  with check (bucket_id = 'hotel-public-media' and public.is_hotel_member((storage.foldername(name))[1]::uuid, array['owner', 'manager', 'supervisor']::public.hotel_role[]));
create policy "Hotel managers access private documents" on storage.objects
  for select to authenticated using (
    bucket_id = 'hotel-private-documents'
    and public.is_hotel_member((storage.foldername(name))[1]::uuid, array['owner', 'manager', 'hr']::public.hotel_role[])
  );
create policy "Hotel managers upload private documents" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'hotel-private-documents'
    and public.is_hotel_member((storage.foldername(name))[1]::uuid, array['owner', 'manager', 'hr']::public.hotel_role[])
  );

grant usage on schema public to anon, authenticated;
grant select on public.hotels, public.room_types, public.amenities, public.room_type_amenities, public.nightly_rates, public.hotel_reviews to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
