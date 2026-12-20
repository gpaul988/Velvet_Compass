alter table public.public_hotel_enquiries
  add column if not exists acknowledgement_status text not null default 'pending'
    check (acknowledgement_status in ('pending', 'sent', 'failed')),
  add column if not exists acknowledgement_error text;

alter table public.staff_account_requests
  add column if not exists applicant_acknowledgement_status text not null default 'pending'
    check (applicant_acknowledgement_status in ('pending', 'sent', 'failed')),
  add column if not exists applicant_acknowledgement_error text;

alter table public.hotel_reviews
  add column if not exists acknowledgement_status text not null default 'pending'
    check (acknowledgement_status in ('pending', 'sent', 'failed')),
  add column if not exists acknowledgement_error text;
