create table public.public_hotel_enquiries (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  enquiry_type text not null check (enquiry_type in ('booking', 'contact')),
  guest_name text not null check (char_length(btrim(guest_name)) between 1 and 120),
  guest_email text not null check (char_length(guest_email) between 3 and 254),
  guest_phone text,
  requested_room_type text,
  check_in date,
  check_out date,
  adults smallint not null default 1 check (adults between 1 and 20),
  children smallint not null default 0 check (children between 0 and 20),
  requested_rooms smallint not null default 1 check (requested_rooms between 1 and 10),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  status text not null default 'new' check (status in ('new', 'reviewing', 'responded', 'closed')),
  created_at timestamptz not null default now(),
  check (
    (enquiry_type = 'contact')
    or (check_in is not null and check_out is not null and check_out > check_in)
  )
);

create index public_hotel_enquiries_hotel_status_created_idx
  on public.public_hotel_enquiries (hotel_id, status, created_at desc);

alter table public.public_hotel_enquiries enable row level security;
revoke all on public.public_hotel_enquiries from anon, authenticated;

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
  p_message text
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

  insert into public.leads (
    hotel_id, full_name, email, phone, source, interest, currency, consent_status
  )
  values (
    p_hotel_id,
    p_guest_name,
    p_guest_email,
    p_guest_phone,
    'website',
    p_message,
    'NGN',
    'unknown'
  )
  returning id into v_lead_id;

  insert into public.public_hotel_enquiries (
    lead_id,
    hotel_id,
    enquiry_type,
    guest_name,
    guest_email,
    guest_phone,
    requested_room_type,
    check_in,
    check_out,
    adults,
    children,
    requested_rooms,
    message
  )
  values (
    v_lead_id,
    p_hotel_id,
    p_enquiry_type,
    p_guest_name,
    p_guest_email,
    p_guest_phone,
    p_requested_room_type,
    p_check_in,
    p_check_out,
    p_adults,
    p_children,
    p_requested_rooms,
    p_message
  )
  returning id into v_enquiry_id;

  return query select v_enquiry_id, v_lead_id, pg_catalog.now();
end;
$$;

revoke all on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text
) from public, anon, authenticated;
grant execute on function public.submit_public_hotel_enquiry(
  uuid, text, text, text, text, text, date, date, smallint, smallint, smallint, text
) to service_role;
