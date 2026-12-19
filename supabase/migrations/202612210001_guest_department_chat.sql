alter table public.service_requests
  drop constraint if exists service_requests_department_check;

alter table public.service_requests
  add constraint service_requests_department_check
  check (department in (
    'housekeeping', 'guest_services', 'event_planning', 'sales_marketing',
    'food_preparation', 'food_beverage', 'purchasing', 'accounts', 'security',
    'information_technology', 'maintenance', 'human_resources', 'spa_wellness'
  ));

drop policy if exists "Active guests create requests for guest-facing departments" on public.service_requests;
create policy "Active guests create requests for guest-facing departments" on public.service_requests
  for insert to authenticated with check (
    guest_id = (select auth.uid())
    and public.is_active_stay_guest(reservation_id)
    and department in (
      'guest_services', 'housekeeping', 'event_planning', 'food_preparation',
      'food_beverage', 'accounts', 'security', 'information_technology',
      'maintenance', 'spa_wellness'
    )
    and exists (
      select 1 from public.reservations r
      where r.id = reservation_id and r.hotel_id = public.service_requests.hotel_id
    )
  );

create or replace function public.bump_service_request_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.service_requests
  set updated_at = now()
  where id = new.service_request_id;
  return new;
end;
$$;

revoke all on function public.bump_service_request_updated_at() from public, anon, authenticated;

drop trigger if exists service_request_messages_bump_request on public.service_request_messages;
create trigger service_request_messages_bump_request
  after insert on public.service_request_messages
  for each row execute function public.bump_service_request_updated_at();
