alter table public.hotel_members
  drop constraint if exists hotel_members_access_level_check,
  add constraint hotel_members_access_level_check
    check (access_level in ('general_manager', 'managing_director', 'department_manager', 'subsection_manager', 'department_staff')),
  drop constraint if exists hotel_members_department_assignment_check,
  add constraint hotel_members_department_assignment_check
    check (
      (access_level in ('general_manager', 'managing_director') and department is null and subsection is null)
      or (access_level = 'department_manager' and department is not null and subsection is null)
      or (access_level in ('subsection_manager', 'department_staff') and department is not null and subsection is not null)
    );

create or replace function public.is_hotel_director(target_hotel_id uuid)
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
      and hm.access_level = 'managing_director'
  );
$$;

create or replace function public.is_hotel_hr_manager(target_hotel_id uuid)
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
      and hm.department = 'human_resources'
      and (
        hm.access_level = 'department_manager'
        or 'hr.accounts.create' = any(hm.permissions)
        or 'staff.tasks.manage' = any(hm.permissions)
      )
  );
$$;

create table public.staff_tasks (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  department text not null,
  subsection text,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  assigned_to uuid not null,
  assigned_by uuid not null,
  due_at timestamptz,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'assigned' check (status in ('assigned', 'acknowledged', 'completed', 'verified', 'cancelled')),
  completed_at timestamptz,
  verified_at timestamptz,
  verified_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (hotel_id, department) references public.hotel_departments(hotel_id, code) on delete restrict,
  foreign key (hotel_id, department, subsection)
    references public.hotel_department_sections(hotel_id, department_code, code) on delete restrict,
  foreign key (hotel_id, assigned_to) references public.hotel_members(hotel_id, user_id) on delete cascade,
  foreign key (hotel_id, assigned_by) references public.hotel_members(hotel_id, user_id) on delete restrict,
  foreign key (hotel_id, verified_by) references public.hotel_members(hotel_id, user_id) on delete set null (verified_by)
);

create index staff_tasks_assignee_status_idx on public.staff_tasks (hotel_id, assigned_to, status, due_at);
create index staff_tasks_department_status_idx on public.staff_tasks (hotel_id, department, status, due_at);
create trigger staff_tasks_updated_at before update on public.staff_tasks
  for each row execute function public.set_updated_at();

create or replace function public.can_assign_staff_task(
  target_hotel_id uuid,
  target_department text,
  target_subsection text,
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
    from public.hotel_members actor
    join public.hotel_members target
      on target.hotel_id = actor.hotel_id
     and target.user_id = target_user_id
     and target.active
    where actor.hotel_id = target_hotel_id
      and actor.user_id = (select auth.uid())
      and actor.active
      and actor.user_id <> target_user_id
      and target.department = target_department
      and target.subsection is not distinct from target_subsection
      and (
        actor.access_level = 'general_manager'
        or actor.access_level = 'managing_director'
        or (
          actor.department = 'human_resources'
          and (
            actor.access_level = 'department_manager'
            or 'staff.tasks.manage' = any(actor.permissions)
          )
        )
        or (
          actor.department = target.department
          and actor.access_level in ('department_manager', 'subsection_manager')
          and target.access_level = 'department_staff'
          and (
            actor.access_level = 'department_manager'
            or actor.subsection = target.subsection
          )
        )
      )
  );
$$;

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
  select public.is_general_manager(target_hotel_id)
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
    );
$$;

create or replace function public.can_update_staff_task(
  target_hotel_id uuid,
  target_department text,
  target_subsection text,
  target_assignee uuid,
  target_status text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_general_manager(target_hotel_id)
    or public.is_hotel_director(target_hotel_id)
    or public.is_hotel_hr_manager(target_hotel_id)
    or (
      target_assignee = (select auth.uid())
      and target_status in ('acknowledged', 'completed')
    )
    or (
      target_status = 'verified'
      and exists (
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

create or replace function public.guard_staff_task_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.completed_at is distinct from old.completed_at and new.status <> 'completed' then
    raise exception 'Completion time is system-managed.'
      using errcode = '42501';
  end if;
  if (new.verified_at is distinct from old.verified_at or new.verified_by is distinct from old.verified_by)
    and new.status <> 'verified' then
    raise exception 'Verification details are system-managed.'
      using errcode = '42501';
  end if;
  if new.status = old.status
    and (new.completed_at is distinct from old.completed_at
      or new.verified_at is distinct from old.verified_at
      or new.verified_by is distinct from old.verified_by) then
    raise exception 'Task completion and verification details are system-managed.'
      using errcode = '42501';
  end if;

  if new.hotel_id is distinct from old.hotel_id
    or new.department is distinct from old.department
    or new.subsection is distinct from old.subsection
    or new.title is distinct from old.title
    or new.description is distinct from old.description
    or new.assigned_to is distinct from old.assigned_to
    or new.assigned_by is distinct from old.assigned_by
    or new.due_at is distinct from old.due_at
    or new.priority is distinct from old.priority
    or new.created_at is distinct from old.created_at then
    raise exception 'Task assignment details cannot be changed after creation.'
      using errcode = '42501';
  end if;

  if public.is_general_manager(old.hotel_id)
    or public.is_hotel_director(old.hotel_id)
    or public.is_hotel_hr_manager(old.hotel_id) then
    if new.status = 'verified' then
      if old.status <> 'completed' then
        raise exception 'Only completed tasks can be confirmed.'
          using errcode = '22023';
      end if;
      new.verified_by = (select auth.uid());
      new.verified_at = now();
    elsif new.status = 'cancelled' and old.status in ('assigned', 'acknowledged', 'completed') then
      return new;
    elsif new.status is distinct from old.status then
      raise exception 'This task status change is not permitted.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if old.assigned_to = (select auth.uid())
    and old.status = 'assigned' and new.status = 'acknowledged' then
    return new;
  end if;

  if old.assigned_to = (select auth.uid())
    and old.status = 'acknowledged' and new.status = 'completed' then
    new.completed_at = now();
    return new;
  end if;

  if old.status = 'completed' and new.status = 'verified'
    and exists (
      select 1 from public.hotel_members actor
      where actor.hotel_id = old.hotel_id
        and actor.user_id = (select auth.uid())
        and actor.active
        and actor.department = old.department
        and actor.access_level in ('department_manager', 'subsection_manager')
        and (actor.access_level = 'department_manager' or actor.subsection = old.subsection)
    ) then
    new.verified_by = (select auth.uid());
    new.verified_at = now();
    return new;
  end if;

  if new.status is distinct from old.status then
    raise exception 'This task status change is not permitted.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger staff_tasks_guard_update before update on public.staff_tasks
  for each row execute function public.guard_staff_task_update();

alter table public.staff_tasks enable row level security;
revoke all on public.staff_tasks from public, anon, authenticated;
grant select, insert, update on public.staff_tasks to authenticated;

create policy "Assigned staff and authorized leaders view tasks" on public.staff_tasks
  for select to authenticated using (
    public.can_view_staff_task(hotel_id, department, subsection, assigned_to)
  );
create policy "Authorized leaders assign staff tasks" on public.staff_tasks
  for insert to authenticated with check (
    assigned_by = (select auth.uid())
    and status = 'assigned'
    and public.can_assign_staff_task(hotel_id, department, subsection, assigned_to)
  );
create policy "Assigned staff and leaders update task status" on public.staff_tasks
  for update to authenticated
  using (public.can_view_staff_task(hotel_id, department, subsection, assigned_to))
  with check (public.can_update_staff_task(hotel_id, department, subsection, assigned_to, status));

revoke all on function public.is_hotel_director(uuid) from public, anon;
revoke all on function public.is_hotel_hr_manager(uuid) from public, anon;
revoke all on function public.can_assign_staff_task(uuid, text, text, uuid) from public, anon;
revoke all on function public.can_view_staff_task(uuid, text, text, uuid) from public, anon;
revoke all on function public.can_update_staff_task(uuid, text, text, uuid, text) from public, anon;
grant execute on function public.is_hotel_director(uuid) to authenticated;
grant execute on function public.is_hotel_hr_manager(uuid) to authenticated;
grant execute on function public.can_assign_staff_task(uuid, text, text, uuid) to authenticated;
grant execute on function public.can_view_staff_task(uuid, text, text, uuid) to authenticated;
grant execute on function public.can_update_staff_task(uuid, text, text, uuid, text) to authenticated;

alter table public.public_hotel_enquiries
  drop constraint if exists public_hotel_enquiries_status_check,
  add constraint public_hotel_enquiries_status_check
    check (status in ('new', 'reviewing', 'responded', 'accepted', 'closed')),
  add column if not exists reservation_id uuid references public.reservations(id) on delete set null;

create unique index if not exists public_hotel_enquiries_reservation_unique_idx
  on public.public_hotel_enquiries(reservation_id)
  where reservation_id is not null;

create table public.booking_confirmation_outbox (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  public_enquiry_id uuid references public.public_hotel_enquiries(id) on delete cascade,
  reservation_ids uuid[] not null,
  guest_email text not null check (char_length(guest_email) between 3 and 254),
  guest_name text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reservation_id),
  unique (public_enquiry_id)
);

alter table public.booking_confirmation_outbox enable row level security;
revoke all on public.booking_confirmation_outbox from public, anon, authenticated;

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
    if auth.role() <> 'service_role' then
      raise exception 'Reservations must be confirmed through the hotel acceptance workflow.'
        using errcode = '42501';
    end if;
    new.approved_by = coalesce(new.approved_by, (select auth.uid()));
    new.approved_at = coalesce(new.approved_at, now());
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

create or replace function public.prevent_direct_confirmed_reservation_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'confirmed' and auth.role() <> 'service_role' then
    raise exception 'Reservations must be confirmed through the hotel acceptance workflow.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger reservations_require_service_accept
  before insert on public.reservations
  for each row execute function public.prevent_direct_confirmed_reservation_insert();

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
    raise exception 'Only pending reservations can be accepted.'
      using errcode = '22023';
  end if;
  if v_reservation.guest_email is null or btrim(v_reservation.guest_email) = '' then
    raise exception 'A guest email is required before accepting this reservation.'
      using errcode = '22023';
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

create or replace function public.accept_public_hotel_enquiry(
  p_enquiry_id uuid,
  p_actor_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enquiry public.public_hotel_enquiries%rowtype;
  v_room_type public.room_types%rowtype;
  v_room_id uuid;
  v_new_reservation_id uuid;
  v_primary_reservation_id uuid;
  v_reservation_ids uuid[] := array[]::uuid[];
  v_nights integer;
  v_index integer;
  v_remaining_children integer;
  v_room_adults integer;
  v_room_children integer;
begin
  select e.* into v_enquiry
  from public.public_hotel_enquiries e
  where e.id = p_enquiry_id and e.enquiry_type = 'booking'
  for update;
  if not found then raise exception 'Booking enquiry not found.' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from public.hotel_members hm
    where hm.hotel_id = v_enquiry.hotel_id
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
    raise exception 'You are not authorized to accept bookings for this hotel.'
      using errcode = '42501';
  end if;
  if v_enquiry.status = 'accepted' and v_enquiry.reservation_id is not null then
    return v_enquiry.reservation_id;
  end if;
  if v_enquiry.status not in ('new', 'reviewing', 'responded') then
    raise exception 'This booking enquiry cannot be accepted in its current state.'
      using errcode = '22023';
  end if;

  select rt.* into v_room_type
  from public.room_types rt
  where rt.hotel_id = v_enquiry.hotel_id
    and rt.active
    and rt.name = v_enquiry.requested_room_type
    and rt.max_guests >= ceil((v_enquiry.adults + v_enquiry.children)::numeric / v_enquiry.requested_rooms)
  for share;
  if not found then
    raise exception 'The requested room category is no longer available.'
      using errcode = 'P0002';
  end if;

  v_nights := v_enquiry.check_out - v_enquiry.check_in;
  v_remaining_children := v_enquiry.children;
  for v_index in 1..v_enquiry.requested_rooms loop
    v_room_adults := v_enquiry.adults / v_enquiry.requested_rooms
      + case when v_index <= v_enquiry.adults % v_enquiry.requested_rooms then 1 else 0 end;
    v_room_children := least(v_remaining_children, v_room_type.max_guests - v_room_adults);
    v_remaining_children := v_remaining_children - v_room_children;

    select room.id into v_room_id
    from public.rooms room
    where room.hotel_id = v_enquiry.hotel_id
      and room.room_type_id = v_room_type.id
      and room.status = 'available'
      and not exists (
        select 1 from public.reservations existing
        where existing.room_id = room.id
          and existing.status in ('pending', 'confirmed', 'checked_in')
          and existing.check_in < v_enquiry.check_out
          and existing.check_out > v_enquiry.check_in
      )
    order by room.room_number
    limit 1
    for update of room skip locked;
    if not found then
      raise exception 'There is not enough available inventory for this booking.'
        using errcode = '23P01';
    end if;

    insert into public.reservations (
      hotel_id, room_id, guest_name, guest_email, guest_phone,
      check_in, check_out, adults, children, total_amount, currency,
      source, special_requests, status, approved_by, approved_at,
      external_reference
    )
    values (
      v_enquiry.hotel_id, v_room_id, v_enquiry.guest_name, v_enquiry.guest_email,
      v_enquiry.guest_phone, v_enquiry.check_in, v_enquiry.check_out,
      v_room_adults::smallint, v_room_children::smallint,
      v_room_type.base_rate * v_nights, v_room_type.currency, 'direct',
      v_enquiry.message, 'confirmed', p_actor_id, now(),
      'web-enquiry:' || v_enquiry.id::text || ':' || v_index::text
    )
    returning id into v_new_reservation_id;

    v_reservation_ids := array_append(v_reservation_ids, v_new_reservation_id);
    if v_primary_reservation_id is null then v_primary_reservation_id := v_new_reservation_id; end if;
  end loop;

  update public.public_hotel_enquiries
  set status = 'accepted', reservation_id = v_primary_reservation_id
  where id = v_enquiry.id;

  insert into public.booking_confirmation_outbox (
    hotel_id, reservation_id, public_enquiry_id, reservation_ids, guest_email, guest_name
  )
  values (
    v_enquiry.hotel_id, v_primary_reservation_id, v_enquiry.id, v_reservation_ids,
    lower(btrim(v_enquiry.guest_email)), v_enquiry.guest_name
  )
  on conflict (public_enquiry_id) do nothing;
  return v_primary_reservation_id;
end;
$$;

revoke all on function public.accept_hotel_reservation(uuid, uuid) from public, anon, authenticated;
revoke all on function public.accept_public_hotel_enquiry(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_hotel_reservation(uuid, uuid) to service_role;
grant execute on function public.accept_public_hotel_enquiry(uuid, uuid) to service_role;
