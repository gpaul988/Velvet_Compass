alter table public.reservations
  add column if not exists public_enquiry_id uuid
    references public.public_hotel_enquiries(id);

create index if not exists reservations_public_enquiry_idx
  on public.reservations (public_enquiry_id)
  where public_enquiry_id is not null;

create or replace function public.hold_public_enquiry_inventory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room_type public.room_types%rowtype;
  v_room_id uuid;
  v_nights integer;
  v_index integer;
  v_remaining_children integer;
  v_room_adults integer;
  v_room_children integer;
begin
  if new.enquiry_type <> 'booking' then
    return new;
  end if;

  if new.requested_room_type is null
    or new.check_in is null
    or new.check_out is null
    or new.check_out <= new.check_in
    or new.requested_rooms < 1 then
    raise exception 'Choose a room and valid stay dates before requesting a booking.'
      using errcode = '22023';
  end if;

  select rt.* into v_room_type
  from public.room_types rt
  where rt.hotel_id = new.hotel_id
    and rt.active
    and rt.name = new.requested_room_type
    and rt.max_guests >= ceil((new.adults + new.children)::numeric / new.requested_rooms)
  for share;
  if not found then
    raise exception 'The requested room category is no longer available.'
      using errcode = 'P0002';
  end if;

  v_nights := new.check_out - new.check_in;
  v_remaining_children := new.children;
  for v_index in 1..new.requested_rooms loop
    v_room_adults := new.adults / new.requested_rooms
      + case when v_index <= new.adults % new.requested_rooms then 1 else 0 end;
    v_room_children := least(v_remaining_children, v_room_type.max_guests - v_room_adults);
    v_remaining_children := v_remaining_children - v_room_children;

    select room.id into v_room_id
    from public.rooms room
    where room.hotel_id = new.hotel_id
      and room.room_type_id = v_room_type.id
      and room.status = 'available'
      and not exists (
        select 1
        from public.reservations existing
        where existing.room_id = room.id
          and existing.status in ('pending', 'confirmed', 'checked_in')
          and existing.check_in < new.check_out
          and existing.check_out > new.check_in
      )
    order by room.room_number
    limit 1
    for update of room skip locked;
    if not found then
      raise exception 'There is not enough available inventory for this booking.'
        using errcode = '23P01';
    end if;

    insert into public.reservations (
      hotel_id, room_id, public_enquiry_id, guest_name, guest_email, guest_phone,
      check_in, check_out, adults, children, total_amount, currency,
      source, special_requests, status, external_reference
    )
    values (
      new.hotel_id, v_room_id, new.id, new.guest_name, new.guest_email, new.guest_phone,
      new.check_in, new.check_out, v_room_adults::smallint, v_room_children::smallint,
      v_room_type.base_rate * v_nights, v_room_type.currency, 'direct',
      new.message, 'pending', 'web-enquiry:' || new.id::text || ':' || v_index::text
    );
  end loop;

  return new;
end;
$$;

create trigger hold_public_enquiry_inventory_after_insert
after insert on public.public_hotel_enquiries
for each row execute function public.hold_public_enquiry_inventory();

create or replace function public.release_public_enquiry_inventory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reservations
  set status = 'cancelled',
      cancelled_at = pg_catalog.now()
  where public_enquiry_id = new.id
    and status = 'pending';
  return new;
end;
$$;

create trigger release_public_enquiry_inventory_after_close
after update of status on public.public_hotel_enquiries
for each row
when (new.status = 'closed' and old.status is distinct from new.status)
execute function public.release_public_enquiry_inventory();

alter function public.accept_public_hotel_enquiry(uuid, uuid)
  rename to accept_public_hotel_enquiry_legacy;

revoke all on function public.accept_public_hotel_enquiry_legacy(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.accept_public_hotel_enquiry_legacy(uuid, uuid)
  to service_role;

create function public.accept_public_hotel_enquiry(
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
  v_reservation_ids uuid[];
  v_primary_reservation_id uuid;
  v_hold_count integer;
begin
  select e.* into v_enquiry
  from public.public_hotel_enquiries e
  where e.id = p_enquiry_id and e.enquiry_type = 'booking'
  for update;
  if not found then
    raise exception 'Booking enquiry not found.' using errcode = 'P0002';
  end if;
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

  select count(*) into v_hold_count
  from public.reservations r
  where r.public_enquiry_id = v_enquiry.id;

  if v_hold_count = 0 then
    return public.accept_public_hotel_enquiry_legacy(p_enquiry_id, p_actor_id);
  end if;

  select count(*), pg_catalog.array_agg(r.id order by r.created_at, r.id)
  into v_hold_count, v_reservation_ids
  from public.reservations r
  where r.public_enquiry_id = v_enquiry.id
    and r.status = 'pending';
  if v_hold_count <> v_enquiry.requested_rooms then
    raise exception 'The held room inventory is no longer available for this booking.'
      using errcode = '23P01';
  end if;

  v_primary_reservation_id := v_reservation_ids[1];
  update public.reservations
  set status = 'confirmed',
      approved_by = p_actor_id,
      approved_at = pg_catalog.now()
  where public_enquiry_id = v_enquiry.id
    and status = 'pending';

  update public.public_hotel_enquiries
  set status = 'accepted',
      reservation_id = v_primary_reservation_id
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

create function public.reject_public_hotel_enquiry(
  p_enquiry_id uuid,
  p_actor_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enquiry public.public_hotel_enquiries%rowtype;
begin
  select e.* into v_enquiry
  from public.public_hotel_enquiries e
  where e.id = p_enquiry_id and e.enquiry_type = 'booking'
  for update;
  if not found then
    raise exception 'Booking enquiry not found.' using errcode = 'P0002';
  end if;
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
    raise exception 'You are not authorized to reject bookings for this hotel.'
      using errcode = '42501';
  end if;
  if v_enquiry.status not in ('new', 'reviewing', 'responded') then
    raise exception 'This booking enquiry cannot be rejected in its current state.'
      using errcode = '22023';
  end if;

  update public.public_hotel_enquiries
  set status = 'closed'
  where id = v_enquiry.id;
end;
$$;

revoke all on function public.accept_public_hotel_enquiry(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.accept_public_hotel_enquiry(uuid, uuid)
  to service_role;
revoke all on function public.reject_public_hotel_enquiry(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.reject_public_hotel_enquiry(uuid, uuid)
  to service_role;
