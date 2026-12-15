alter table public.hotels
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'hotels_coordinates_valid'
      and conrelid = 'public.hotels'::regclass
  ) then
    alter table public.hotels
      add constraint hotels_coordinates_valid
      check (
        (latitude is null and longitude is null)
        or (
          latitude between -90 and 90
          and longitude between -180 and 180
        )
      );
  end if;
end;
$$;

create index if not exists hotels_published_locations_idx
  on public.hotels (city, name)
  where published = true;
