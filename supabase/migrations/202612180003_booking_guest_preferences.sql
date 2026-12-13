alter table public.public_hotel_enquiries
  add column if not exists guest_nationality text,
  add column if not exists preferred_language text,
  add column if not exists arrival_time time,
  add column if not exists accessibility_needs text,
  add column if not exists dietary_requirements text;

alter table public.guest_identity_records
  add column if not exists guest_nationality text,
  add column if not exists preferred_language text,
  add column if not exists arrival_time time,
  add column if not exists accessibility_needs text,
  add column if not exists dietary_requirements text;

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
      or new.next_of_kin_email is null
      or new.guest_address_line1 is null
      or new.guest_address_city is null
      or new.guest_address_region is null
      or new.guest_address_country is null
      or new.next_of_kin_address_line1 is null
      or new.next_of_kin_address_city is null
      or new.next_of_kin_address_region is null
      or new.next_of_kin_address_country is null then
      raise exception 'Complete guest address, identification, and next-of-kin details before confirming this reservation.'
        using errcode = '22023';
    end if;

    insert into public.guest_identity_records (
      hotel_id, reservation_id, enquiry_id, guest_name, guest_email, guest_phone,
      document_type, document_number, document_country, document_expiry,
      next_of_kin_name, next_of_kin_relationship, next_of_kin_phone, next_of_kin_email,
      guest_nationality, preferred_language, arrival_time, accessibility_needs, dietary_requirements,
      guest_address_line1, guest_address_line2, guest_address_city, guest_address_region,
      guest_address_postal_code, guest_address_country,
      next_of_kin_address_line1, next_of_kin_address_line2, next_of_kin_address_city,
      next_of_kin_address_region, next_of_kin_address_postal_code, next_of_kin_address_country
    )
    values (
      new.hotel_id, new.reservation_id, new.id, new.guest_name, new.guest_email, new.guest_phone,
      new.identity_document_type, new.identity_document_number, new.identity_document_country,
      new.identity_document_expiry, new.next_of_kin_name, new.next_of_kin_relationship,
      new.next_of_kin_phone, new.next_of_kin_email,
      new.guest_nationality, new.preferred_language, new.arrival_time,
      new.accessibility_needs, new.dietary_requirements,
      new.guest_address_line1, new.guest_address_line2, new.guest_address_city, new.guest_address_region,
      new.guest_address_postal_code, new.guest_address_country,
      new.next_of_kin_address_line1, new.next_of_kin_address_line2, new.next_of_kin_address_city,
      new.next_of_kin_address_region, new.next_of_kin_address_postal_code, new.next_of_kin_address_country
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
        next_of_kin_email = null,
        guest_nationality = null,
        preferred_language = null,
        arrival_time = null,
        accessibility_needs = null,
        dietary_requirements = null,
        guest_address_line1 = null,
        guest_address_line2 = null,
        guest_address_city = null,
        guest_address_region = null,
        guest_address_postal_code = null,
        guest_address_country = null,
        next_of_kin_address_line1 = null,
        next_of_kin_address_line2 = null,
        next_of_kin_address_city = null,
        next_of_kin_address_region = null,
        next_of_kin_address_postal_code = null,
        next_of_kin_address_country = null
    where id = new.id;
  end if;
  return new;
end;
$$;

drop function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text, boolean,
  text, text, text, text, text, text, text, text, text, text, text, text
);

create function public.submit_public_hotel_enquiry(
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
  p_next_of_kin_email text default null,
  p_guest_data_consent boolean default false,
  p_guest_address_line1 text default null,
  p_guest_address_line2 text default null,
  p_guest_address_city text default null,
  p_guest_address_region text default null,
  p_guest_address_postal_code text default null,
  p_guest_address_country text default null,
  p_next_of_kin_address_line1 text default null,
  p_next_of_kin_address_line2 text default null,
  p_next_of_kin_address_city text default null,
  p_next_of_kin_address_region text default null,
  p_next_of_kin_address_postal_code text default null,
  p_next_of_kin_address_country text default null,
  p_guest_nationality text default null,
  p_preferred_language text default null,
  p_arrival_time time default null,
  p_accessibility_needs text default null,
  p_dietary_requirements text default null
)
returns table (enquiry_id uuid, lead_id uuid, created_at timestamptz)
language plpgsql
set search_path = ''
as $$
declare
  v_lead_id uuid;
  v_enquiry_id uuid;
begin
  if p_enquiry_type not in ('booking', 'contact') then
    raise exception 'Enquiry type must be booking or contact.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.hotels h
    where h.id = p_hotel_id and h.published
  ) then
    raise exception 'Hotel public profile is not published.';
  end if;

  if p_enquiry_type = 'booking' and (
    p_guest_data_consent is distinct from true
    or nullif(btrim(p_identity_document_type), '') is null
    or nullif(btrim(p_identity_document_number), '') is null
    or nullif(btrim(p_identity_document_country), '') is null
    or p_identity_document_expiry is null
    or nullif(btrim(p_next_of_kin_name), '') is null
    or nullif(btrim(p_next_of_kin_relationship), '') is null
    or nullif(btrim(p_next_of_kin_phone), '') is null
    or nullif(btrim(p_next_of_kin_email), '') is null
    or nullif(btrim(p_guest_address_line1), '') is null
    or nullif(btrim(p_guest_address_city), '') is null
    or nullif(btrim(p_guest_address_region), '') is null
    or nullif(btrim(p_guest_address_country), '') is null
    or nullif(btrim(p_next_of_kin_address_line1), '') is null
    or nullif(btrim(p_next_of_kin_address_city), '') is null
    or nullif(btrim(p_next_of_kin_address_region), '') is null
    or nullif(btrim(p_next_of_kin_address_country), '') is null
  ) then
    raise exception 'Guest consent, identification, residential address, and next-of-kin details are required for bookings.'
      using errcode = '22023';
  end if;

  insert into public.leads (
    hotel_id, full_name, email, phone, source, interest, currency,
    consent_status, consent_updated_at
  )
  values (
    p_hotel_id, p_guest_name, p_guest_email, p_guest_phone, 'website',
    p_message, 'NGN',
    case when p_guest_data_consent then 'opted_in' else 'unknown' end,
    case when p_guest_data_consent then pg_catalog.now() else null end
  )
  returning id into v_lead_id;

  insert into public.public_hotel_enquiries (
    lead_id, hotel_id, enquiry_type, guest_name, guest_email, guest_phone,
    requested_room_type, check_in, check_out, adults, children,
    requested_rooms, message, identity_document_type, identity_document_number,
    identity_document_country, identity_document_expiry, next_of_kin_name,
    next_of_kin_relationship, next_of_kin_phone, next_of_kin_email,
    guest_address_line1, guest_address_line2, guest_address_city, guest_address_region,
    guest_address_postal_code, guest_address_country,
    next_of_kin_address_line1, next_of_kin_address_line2, next_of_kin_address_city,
    next_of_kin_address_region, next_of_kin_address_postal_code, next_of_kin_address_country,
    guest_nationality, preferred_language, arrival_time, accessibility_needs, dietary_requirements
  )
  values (
    v_lead_id, p_hotel_id, p_enquiry_type, p_guest_name, p_guest_email, p_guest_phone,
    p_requested_room_type, p_check_in, p_check_out, p_adults, p_children,
    p_requested_rooms, p_message, p_identity_document_type, p_identity_document_number,
    p_identity_document_country, p_identity_document_expiry, p_next_of_kin_name,
    p_next_of_kin_relationship, p_next_of_kin_phone, p_next_of_kin_email,
    p_guest_address_line1, p_guest_address_line2, p_guest_address_city, p_guest_address_region,
    p_guest_address_postal_code, p_guest_address_country,
    p_next_of_kin_address_line1, p_next_of_kin_address_line2, p_next_of_kin_address_city,
    p_next_of_kin_address_region, p_next_of_kin_address_postal_code, p_next_of_kin_address_country,
    p_guest_nationality, p_preferred_language, p_arrival_time, p_accessibility_needs, p_dietary_requirements
  )
  returning id into v_enquiry_id;

  return query select v_enquiry_id, v_lead_id, pg_catalog.now();
end;
$$;

revoke all on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text, boolean,
  text, text, text, text, text, text, text, text, text, text, text, text,
  text, text, time, text, text
) from public, anon, authenticated;
grant execute on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text, boolean,
  text, text, text, text, text, text, text, text, text, text, text, text,
  text, text, time, text, text
) to service_role;
