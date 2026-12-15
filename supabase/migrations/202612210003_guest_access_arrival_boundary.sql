create or replace function public.is_active_stay_guest(target_reservation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reservations r
    where r.id = target_reservation_id
      and r.guest_id = (select auth.uid())
      and r.status = 'checked_in'
      and (now() at time zone r.hotel_timezone)::date >= r.check_in
      and (now() at time zone r.hotel_timezone) < (r.check_out + r.checkout_time)
  );
$$;
