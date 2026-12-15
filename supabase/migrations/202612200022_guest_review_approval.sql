alter table public.hotel_reviews
  add column if not exists display_name text,
  add column if not exists publication_consent boolean not null default false;

alter table public.hotel_reviews
  drop constraint if exists hotel_reviews_display_name_length_check,
  add constraint hotel_reviews_display_name_length_check
    check (display_name is null or char_length(btrim(display_name)) between 1 and 80);

create index if not exists hotel_reviews_hotel_status_created_idx
  on public.hotel_reviews (hotel_id, status, created_at desc);
create index if not exists hotel_reviews_guest_created_idx
  on public.hotel_reviews (guest_id, created_at desc);

drop policy if exists "Guests review completed stays" on public.hotel_reviews;
create policy "Guests review completed stays with publication consent" on public.hotel_reviews
  for insert to authenticated
  with check (
    guest_id = (select auth.uid())
    and publication_consent
    and status = 'pending'
    and moderated_by is null
    and moderated_at is null
    and exists (
      select 1
      from public.reservations r
      where r.id = reservation_id
        and r.hotel_id = public.hotel_reviews.hotel_id
        and r.guest_id = (select auth.uid())
        and r.status = 'checked_out'
    )
  );

drop policy if exists "Only GM moderates hotel reviews" on public.hotel_reviews;
create policy "Guest Services managers moderate hotel reviews" on public.hotel_reviews
  for update to authenticated
  using (public.has_department_permission(hotel_id, 'guest_services', 'reviews.manage'))
  with check (public.has_department_permission(hotel_id, 'guest_services', 'reviews.manage'));

drop policy if exists "Guests see published reviews and GM sees hotel reviews" on public.hotel_reviews;
create policy "Guests and authorized staff view hotel reviews" on public.hotel_reviews
  for select to anon, authenticated
  using (
    (status = 'published' and publication_consent
      and exists (select 1 from public.hotels h where h.id = hotel_id and h.published))
    or guest_id = (select auth.uid())
    or public.has_department_permission(hotel_id, 'guest_services', 'reviews.view')
  );

create or replace function public.validate_hotel_review_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.title := nullif(btrim(new.title), '');
    new.display_name := nullif(btrim(new.display_name), '');
    if not new.publication_consent or new.status <> 'pending'
      or new.moderated_by is not null or new.moderated_at is not null
      or char_length(btrim(new.body)) not between 20 and 2000
      or char_length(new.title) > 100
      or char_length(new.display_name) > 80 then
      raise exception 'Guest reviews require publication consent and must enter the pending queue';
    end if;
    return new;
  end if;

  if auth.role() <> 'service_role' then
    if not public.has_department_permission(new.hotel_id, 'guest_services', 'reviews.manage')
      or auth.uid() is null
      or old.status <> 'pending'
      or new.status not in ('published', 'rejected')
      or new.moderated_by is distinct from auth.uid() then
      raise exception 'Only an authorized reviewer can approve or reject a pending guest review';
    end if;
  end if;

  if (new.hotel_id, new.reservation_id, new.guest_id, new.rating, new.title, new.body,
      new.display_name, new.publication_consent, new.created_at)
    is distinct from
      (old.hotel_id, old.reservation_id, old.guest_id, old.rating, old.title, old.body,
      old.display_name, old.publication_consent, old.created_at) then
    raise exception 'Guest review content cannot be changed during moderation';
  end if;

  new.moderated_at := now();
  return new;
end;
$$;

drop trigger if exists validate_hotel_review_change on public.hotel_reviews;
create trigger validate_hotel_review_change
  before insert or update on public.hotel_reviews
  for each row execute function public.validate_hotel_review_change();

revoke select, insert, update on public.hotel_reviews from anon, authenticated;
grant select (id, hotel_id, rating, title, body, display_name, status, created_at)
  on public.hotel_reviews to anon, authenticated;
grant insert (hotel_id, reservation_id, guest_id, rating, title, body, display_name, publication_consent)
  on public.hotel_reviews to authenticated;
grant update (status, moderated_by, moderated_at)
  on public.hotel_reviews to authenticated;
