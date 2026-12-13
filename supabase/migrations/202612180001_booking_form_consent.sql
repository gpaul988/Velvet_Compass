drop function if exists public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text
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
  p_guest_data_consent boolean default false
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
  ) then
    raise exception 'Guest consent, identification, and next-of-kin details are required for bookings.'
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
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text, boolean
) from public, anon, authenticated;
grant execute on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text,
  text, text, text, date, text, text, text, text, boolean
) to service_role;
