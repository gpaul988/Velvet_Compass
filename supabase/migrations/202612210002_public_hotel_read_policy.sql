drop policy if exists "Published hotels are public" on public.hotels;

create policy "Published hotels are public"
  on public.hotels for select to anon
  using (published);

create policy "Published and member hotels are visible"
  on public.hotels for select to authenticated
  using (published or public.is_hotel_member(id));
