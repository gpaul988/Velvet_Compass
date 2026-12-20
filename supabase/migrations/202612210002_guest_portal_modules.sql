alter table public.service_requests
  add column if not exists category text not null default 'services',
  add column if not exists request_data jsonb not null default '{}'::jsonb,
  add column if not exists attachment_paths text[] not null default '{}',
  add column if not exists priority text not null default 'normal';

alter table public.service_request_messages
  add column if not exists attachment_paths text[] not null default '{}';

alter table public.service_requests
  add constraint service_requests_category_check
    check (category in (
      'stay', 'housekeeping', 'maintenance', 'dining', 'spa', 'concierge',
      'front-desk', 'laundry', 'special-requests', 'events', 'billing',
      'feedback', 'notifications', 'profile', 'help', 'services', 'messages'
    )),
  add constraint service_requests_priority_check
    check (priority in ('normal', 'urgent')),
  add constraint service_requests_request_data_object_check
    check (jsonb_typeof(request_data) = 'object');

create index service_requests_guest_category_idx
  on public.service_requests (guest_id, category, created_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guest-request-attachments', 'guest-request-attachments', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Guests upload their own stay request photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'guest-request-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Guests view their own stay request photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'guest-request-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.notify_guest_of_service_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.status::text <> 'cancelled' then
    insert into public.guest_notifications (profile_id, reservation_id, notification_type, title, body)
    values (
      new.guest_id,
      new.reservation_id,
      'service_request_status',
      'Request status updated',
      new.title || ' is now ' || replace(new.status::text, '_', ' ') || '.'
    );
  end if;
  return new;
end;
$$;

create trigger service_request_guest_status_notification
  after update of status on public.service_requests
  for each row execute function public.notify_guest_of_service_request_update();

create or replace function public.notify_guest_of_staff_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_request public.service_requests%rowtype;
begin
  select * into target_request
  from public.service_requests
  where id = new.service_request_id;

  if target_request.id is not null and new.sender_id is distinct from target_request.guest_id then
    insert into public.guest_notifications (profile_id, reservation_id, notification_type, title, body)
    values (
      target_request.guest_id,
      target_request.reservation_id,
      'service_request_message',
      'New message from the hotel',
      'The hotel team replied to "' || target_request.title || '".'
    );
  end if;
  return new;
end;
$$;

create trigger service_request_guest_message_notification
  after insert on public.service_request_messages
  for each row execute function public.notify_guest_of_staff_message();
