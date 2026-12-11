create or replace function public.claim_guest_reservations()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  verified_email text;
  claimed_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to link guest reservations';
  end if;

  select lower(u.email)
    into verified_email
    from auth.users u
   where u.id = auth.uid()
     and u.email_confirmed_at is not null;

  if verified_email is null then
    raise exception 'Verify your email address before linking reservations';
  end if;

  update public.reservations r
     set guest_id = auth.uid()
   where r.guest_id is null
     and r.guest_email is not null
     and lower(btrim(r.guest_email)) = verified_email;

  get diagnostics claimed_count = row_count;
  return claimed_count;
end;
$$;

revoke all on function public.claim_guest_reservations() from public, anon;
grant execute on function public.claim_guest_reservations() to authenticated;
