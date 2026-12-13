alter table public.public_hotel_enquiries
  add column if not exists identity_document_type text,
  add column if not exists identity_document_number text,
  add column if not exists identity_document_country text,
  add column if not exists identity_document_expiry date,
  add column if not exists next_of_kin_name text,
  add column if not exists next_of_kin_relationship text,
  add column if not exists next_of_kin_phone text,
  add column if not exists next_of_kin_email text;

create table public.guest_identity_records (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  enquiry_id uuid references public.public_hotel_enquiries(id) on delete set null,
  guest_name text not null,
  guest_email text not null,
  guest_phone text,
  document_type text not null,
  document_number text not null,
  document_country text not null,
  document_expiry date not null,
  next_of_kin_name text not null,
  next_of_kin_relationship text not null,
  next_of_kin_phone text not null,
  next_of_kin_email text not null,
  created_at timestamptz not null default now(),
  unique (reservation_id),
  foreign key (hotel_id, reservation_id) references public.reservations(hotel_id, id) on delete cascade
);

alter table public.guest_identity_records enable row level security;
revoke all on public.guest_identity_records from public, anon, authenticated;
grant select on public.guest_identity_records to authenticated;

create policy "Guest identity is restricted to hotel leadership and reservations"
  on public.guest_identity_records for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'guest_services', 'reservations.view')
    or public.has_department_permission(hotel_id, 'guest_services', 'reservations.manage')
  );

create or replace function public.record_accepted_guest_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.enquiry_type = 'booking'
    and new.status = 'accepted'
    and new.reservation_id is not null
    and old.reservation_id is distinct from new.reservation_id then
    if new.identity_document_type is null
      or new.identity_document_number is null
      or new.identity_document_country is null
      or new.identity_document_expiry is null
      or new.next_of_kin_name is null
      or new.next_of_kin_relationship is null
      or new.next_of_kin_phone is null
      or new.next_of_kin_email is null then
      raise exception 'Guest identification and next-of-kin details are required before confirming a booking.'
        using errcode = '22023';
    end if;
    insert into public.guest_identity_records (
      hotel_id, reservation_id, enquiry_id, guest_name, guest_email, guest_phone,
      document_type, document_number, document_country, document_expiry,
      next_of_kin_name, next_of_kin_relationship, next_of_kin_phone, next_of_kin_email
    )
    values (
      new.hotel_id, new.reservation_id, new.id, new.guest_name, new.guest_email, new.guest_phone,
      new.identity_document_type, new.identity_document_number, new.identity_document_country,
      new.identity_document_expiry, new.next_of_kin_name, new.next_of_kin_relationship,
      new.next_of_kin_phone, new.next_of_kin_email
    )
    on conflict (reservation_id) do nothing;
    update public.public_hotel_enquiries
    set identity_document_type = null,
        identity_document_number = null,
        identity_document_country = null,
        identity_document_expiry = null,
        next_of_kin_name = null,
        next_of_kin_relationship = null,
        next_of_kin_phone = null,
        next_of_kin_email = null
    where id = new.id;
  end if;
  return new;
end;
$$;

create trigger public_enquiries_record_guest_identity
  after update of status, reservation_id on public.public_hotel_enquiries
  for each row execute function public.record_accepted_guest_identity();

create table public.staff_account_requests (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
  email text not null check (char_length(email) between 3 and 254),
  phone text not null check (char_length(phone) between 5 and 40),
  requested_department text not null,
  preferred_position text not null check (char_length(btrim(preferred_position)) between 2 and 120),
  experience_summary text not null default '' check (char_length(experience_summary) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  notification_status text not null default 'pending' check (notification_status in ('pending', 'sent', 'failed')),
  notification_error text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (hotel_id, requested_department)
    references public.hotel_departments(hotel_id, code) on delete restrict
);

create unique index staff_account_requests_pending_email_idx
  on public.staff_account_requests (hotel_id, lower(email))
  where status = 'pending';
create index staff_account_requests_hotel_status_created_idx
  on public.staff_account_requests (hotel_id, status, created_at desc);
alter table public.staff_account_requests enable row level security;
revoke all on public.staff_account_requests from public, anon, authenticated;

create table public.employee_onboarding (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  employee_id uuid not null references public.profiles(id) on delete cascade,
  legal_name text,
  date_of_birth date,
  home_address text,
  personal_phone text,
  credentials_summary text not null default '' check (char_length(credentials_summary) <= 5000),
  next_of_kin_name text,
  next_of_kin_relationship text,
  next_of_kin_phone text,
  next_of_kin_email text,
  referee_name text,
  referee_relationship text,
  referee_email text,
  profile_photo_path text,
  status text not null default 'awaiting_referee' check (status in ('awaiting_referee', 'complete')),
  referee_token_hash text,
  referee_token_expires_at timestamptz,
  referee_verified_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, employee_id),
  foreign key (hotel_id, employee_id) references public.hotel_members(hotel_id, user_id) on delete cascade,
  check (
    (status = 'complete' and referee_verified_at is not null)
    or (status = 'awaiting_referee' and referee_verified_at is null)
  )
);

insert into public.employee_onboarding (hotel_id, employee_id, credentials_summary, status, referee_verified_at)
select hm.hotel_id, hm.user_id, '', 'complete', now()
from public.hotel_members hm
where hm.active
on conflict (hotel_id, employee_id) do nothing;

create index employee_onboarding_hotel_status_idx
  on public.employee_onboarding (hotel_id, status);
create trigger employee_onboarding_updated_at before update on public.employee_onboarding
  for each row execute function public.set_updated_at();

alter table public.employee_onboarding enable row level security;
revoke all on public.employee_onboarding from public, anon, authenticated;
grant select on public.employee_onboarding to authenticated;

create policy "Employees view their own onboarding status"
  on public.employee_onboarding for select to authenticated
  using (employee_id = (select auth.uid()));
create policy "GM and HR view onboarding records"
  on public.employee_onboarding for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.records.view')
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.records.manage')
  );

create or replace function public.has_completed_employee_onboarding(
  target_hotel_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.employee_onboarding eo
    where eo.hotel_id = target_hotel_id
      and eo.employee_id = target_user_id
      and eo.status = 'complete'
      and eo.referee_verified_at is not null
  );
$$;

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
      and public.has_completed_employee_onboarding(hm.hotel_id, hm.user_id)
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
  select (
    public.is_general_manager(target_hotel_id)
    and public.has_completed_employee_onboarding(target_hotel_id, (select auth.uid()))
  )
    or exists (
      select 1
      from public.hotel_members hm
      where hm.hotel_id = target_hotel_id
        and hm.user_id = (select auth.uid())
        and hm.active
        and public.has_completed_employee_onboarding(hm.hotel_id, hm.user_id)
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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('staff-onboarding', 'staff-onboarding', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Employees upload own onboarding photo" on storage.objects;
drop policy if exists "Employees update own onboarding photo" on storage.objects;
drop policy if exists "Employees and HR view onboarding photos" on storage.objects;
create policy "Employees upload own onboarding photo" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'staff-onboarding'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1 from public.hotel_members hm
      where hm.hotel_id::text = (storage.foldername(name))[1]
        and hm.user_id = (select auth.uid())
        and hm.active
    )
  );
create policy "Employees update own onboarding photo" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'staff-onboarding'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'staff-onboarding'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );
create policy "Employees and HR view onboarding photos" on storage.objects
  for select to authenticated using (
    bucket_id = 'staff-onboarding'
    and (
      (storage.foldername(name))[2] = (select auth.uid())::text
      or (
        exists (
          select 1 from public.hotel_members hm
          where hm.hotel_id::text = (storage.foldername(name))[1]
            and hm.user_id = (select auth.uid())
            and hm.active
            and (
              hm.access_level = 'general_manager'
              or public.has_department_permission(hm.hotel_id, 'human_resources', 'hr.records.view')
              or public.has_department_permission(hm.hotel_id, 'human_resources', 'hr.records.manage')
            )
        )
      )
    )
  );

create or replace function public.submit_public_hotel_enquiry(
  p_hotel_id uuid,
  p_enquiry_type text,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text,
  p_requested_room_type text,
  p_check_in date,
  p_check_out date,
  p_adults smallint,
  p_children smallint,
  p_requested_rooms smallint,
  p_message text,
  p_identity_document_type text default null,
  p_identity_document_number text default null,
  p_identity_document_country text default null,
  p_identity_document_expiry date default null,
  p_next_of_kin_name text default null,
  p_next_of_kin_relationship text default null,
  p_next_of_kin_phone text default null,
  p_next_of_kin_email text default null
)
returns table (enquiry_id uuid, lead_id uuid, created_at timestamptz)
language plpgsql
set search_path = ''
as $$
declare
  v_lead_id uuid;
  v_enquiry_id uuid;
begin
  if not exists (
    select 1 from public.hotels h
    where h.id = p_hotel_id and h.published
  ) then
    raise exception 'Hotel public profile is not published.';
  end if;
  if p_enquiry_type = 'booking' and (
    nullif(btrim(p_identity_document_type), '') is null
    or nullif(btrim(p_identity_document_number), '') is null
    or nullif(btrim(p_identity_document_country), '') is null
    or p_identity_document_expiry is null
    or nullif(btrim(p_next_of_kin_name), '') is null
    or nullif(btrim(p_next_of_kin_relationship), '') is null
    or nullif(btrim(p_next_of_kin_phone), '') is null
    or nullif(btrim(p_next_of_kin_email), '') is null
  ) then
    raise exception 'Guest identification and next-of-kin details are required for bookings.';
  end if;

  insert into public.leads (
    hotel_id, full_name, email, phone, source, interest, currency, consent_status
  )
  values (
    p_hotel_id, p_guest_name, p_guest_email, p_guest_phone, 'website',
    p_message, 'NGN', 'unknown'
  )
  returning id into v_lead_id;

  insert into public.public_hotel_enquiries (
    lead_id, hotel_id, enquiry_type, guest_name, guest_email, guest_phone,
    requested_room_type, check_in, check_out, adults, children,
    requested_rooms, message, identity_document_type, identity_document_number,
    identity_document_country, identity_document_expiry, next_of_kin_name,
    next_of_kin_relationship, next_of_kin_phone, next_of_kin_email
  )
  values (
    v_lead_id, p_hotel_id, p_enquiry_type, p_guest_name, p_guest_email, p_guest_phone,
    p_requested_room_type, p_check_in, p_check_out, p_adults, p_children,
    p_requested_rooms, p_message, p_identity_document_type, p_identity_document_number,
    p_identity_document_country, p_identity_document_expiry, p_next_of_kin_name,
    p_next_of_kin_relationship, p_next_of_kin_phone, p_next_of_kin_email
  )
  returning id into v_enquiry_id;

  return query select v_enquiry_id, v_lead_id, pg_catalog.now();
end;
$$;

revoke all on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text
) from public, anon, authenticated;
revoke all on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text
) to service_role;

drop function if exists public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text
);
revoke all on function public.has_completed_employee_onboarding(uuid, uuid) from public, anon;
revoke all on function public.is_hotel_member(uuid, public.hotel_role[]) from public, anon;
revoke all on function public.has_department_permission(uuid, text, text, text) from public, anon;
grant execute on function public.has_completed_employee_onboarding(uuid, uuid) to authenticated;
grant execute on function public.is_hotel_member(uuid, public.hotel_role[]) to authenticated;
grant execute on function public.has_department_permission(uuid, text, text, text) to authenticated;
revoke all on function public.record_accepted_guest_identity() from public, anon, authenticated;

create or replace function public.accept_hotel_reservation(
  p_reservation_id uuid,
  p_actor_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.reservations%rowtype;
begin
  select r.* into v_reservation
  from public.reservations r
  where r.id = p_reservation_id
  for update;
  if not found then raise exception 'Reservation not found.' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from public.hotel_members hm
    where hm.hotel_id = v_reservation.hotel_id
      and hm.user_id = p_actor_id
      and hm.active
      and (
        hm.access_level in ('general_manager', 'managing_director')
        or (hm.department = 'guest_services' and (
          hm.access_level = 'department_manager'
          or 'reservations.manage' = any(hm.permissions)
        ))
      )
  ) then
    raise exception 'You are not authorized to accept reservations for this hotel.'
      using errcode = '42501';
  end if;
  if v_reservation.status = 'confirmed' then
    return v_reservation.id;
  end if;
  if v_reservation.status <> 'pending' then
    raise exception 'Only pending reservations can be accepted.' using errcode = '22023';
  end if;
  if v_reservation.guest_email is null or btrim(v_reservation.guest_email) = '' then
    raise exception 'A guest email is required before accepting this reservation.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.guest_identity_records gir where gir.reservation_id = v_reservation.id) then
    raise exception 'Complete guest identification and next-of-kin details before accepting this reservation.' using errcode = '22023';
  end if;

  update public.reservations
  set status = 'confirmed', approved_by = p_actor_id, approved_at = now()
  where id = v_reservation.id;

  insert into public.booking_confirmation_outbox (
    hotel_id, reservation_id, reservation_ids, guest_email, guest_name
  )
  values (
    v_reservation.hotel_id, v_reservation.id, array[v_reservation.id],
    lower(btrim(v_reservation.guest_email)), v_reservation.guest_name
  )
  on conflict (reservation_id) do nothing;
  return v_reservation.id;
end;
$$;

revoke all on function public.accept_hotel_reservation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_hotel_reservation(uuid, uuid) to service_role;

create or replace function public.can_view_staff_task(
  target_hotel_id uuid,
  target_department text,
  target_subsection text,
  target_assignee uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_completed_employee_onboarding(target_hotel_id, (select auth.uid()))
    and (
      public.is_general_manager(target_hotel_id)
      or public.is_hotel_director(target_hotel_id)
      or public.is_hotel_hr_manager(target_hotel_id)
      or target_assignee = (select auth.uid())
      or exists (
        select 1 from public.hotel_members actor
        where actor.hotel_id = target_hotel_id
          and actor.user_id = (select auth.uid())
          and actor.active
          and actor.department = target_department
          and actor.access_level in ('department_manager', 'subsection_manager')
          and (actor.access_level = 'department_manager' or actor.subsection = target_subsection)
      )
    );
$$;

revoke all on function public.can_view_staff_task(uuid, text, text, uuid) from public, anon;
grant execute on function public.can_view_staff_task(uuid, text, text, uuid) to authenticated;
