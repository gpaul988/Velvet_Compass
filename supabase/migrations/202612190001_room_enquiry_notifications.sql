alter table public.public_hotel_enquiries
  add column if not exists notification_status text not null default 'pending'
    check (notification_status in ('pending', 'sent', 'failed')),
  add column if not exists notification_error text;
