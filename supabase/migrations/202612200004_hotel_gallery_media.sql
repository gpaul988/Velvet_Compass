create table if not exists public.hotel_gallery_items (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  storage_path text not null,
  media_type text not null check (media_type in ('image', 'video')),
  category text not null check (category in (
    'architecture', 'rooms', 'dining', 'spa', 'experiences', 'events', 'destination'
  )),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  caption text not null default '' check (char_length(caption) <= 500),
  alt_text text not null check (char_length(btrim(alt_text)) between 2 and 240),
  active boolean not null default false,
  sort_order integer not null default 0,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, storage_path),
  check (storage_path like hotel_id::text || '/gallery/%')
);

create index if not exists hotel_gallery_items_public_order_idx
  on public.hotel_gallery_items (hotel_id, active, category, sort_order, created_at desc);

alter table public.hotel_gallery_items enable row level security;

create policy "Published hotel gallery is publicly readable"
  on public.hotel_gallery_items for select
  using (active = true);

create policy "Gallery editors read their hotel gallery"
  on public.hotel_gallery_items for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'sales_marketing', 'gallery.manage', 'digital_marketing')
  );

create policy "Gallery editors upload hotel gallery metadata"
  on public.hotel_gallery_items for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and (
      public.is_general_manager(hotel_id)
      or public.has_department_permission(hotel_id, 'sales_marketing', 'gallery.manage', 'digital_marketing')
    )
    and (not active or public.is_general_manager(hotel_id))
  );

create policy "Gallery editors update drafts and GM publishes"
  on public.hotel_gallery_items for update to authenticated
  using (
    public.is_general_manager(hotel_id)
    or (
      not active
      and uploaded_by = auth.uid()
      and public.has_department_permission(hotel_id, 'sales_marketing', 'gallery.manage', 'digital_marketing')
    )
  )
  with check (
    public.is_general_manager(hotel_id)
    or (
      not active
      and uploaded_by = auth.uid()
      and public.has_department_permission(hotel_id, 'sales_marketing', 'gallery.manage', 'digital_marketing')
    )
  );

create policy "Gallery editors delete their own drafts"
  on public.hotel_gallery_items for delete to authenticated
  using (
    public.is_general_manager(hotel_id)
    or (
      not active
      and uploaded_by = auth.uid()
      and public.has_department_permission(hotel_id, 'sales_marketing', 'gallery.manage', 'digital_marketing')
    )
  );

create or replace function public.validate_hotel_gallery_item()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.uploaded_by := auth.uid();
  else
    new.uploaded_by := old.uploaded_by;
    if old.active and not public.is_general_manager(old.hotel_id) then
      raise exception 'Only a general manager can change published gallery content';
    end if;
  end if;

  if new.active and not public.is_general_manager(new.hotel_id) then
    raise exception 'Only a general manager can publish gallery content';
  end if;

  if new.storage_path !~ ('^' || new.hotel_id::text || '/gallery/[A-Za-z0-9._-]+$') then
    raise exception 'Gallery media must use the hotel gallery storage folder';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists validate_hotel_gallery_item on public.hotel_gallery_items;
create trigger validate_hotel_gallery_item
  before insert or update on public.hotel_gallery_items
  for each row execute function public.validate_hotel_gallery_item();

grant select, insert, update, delete on public.hotel_gallery_items to authenticated;
grant select on public.hotel_gallery_items to anon;

update storage.buckets
set file_size_limit = 104857600,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp',
      'video/mp4', 'video/webm'
    ]
where id = 'hotel-public-media';

drop policy if exists "Only GM uploads hotel media" on storage.objects;
drop policy if exists "Only GM updates hotel media" on storage.objects;

create policy "Hotel teams upload gallery media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'hotel-public-media'
    and (
      public.is_general_manager((storage.foldername(name))[1]::uuid)
      or (
        (storage.foldername(name))[2] = 'gallery'
        and public.has_department_permission(
          (storage.foldername(name))[1]::uuid,
          'sales_marketing',
          'gallery.manage',
          'digital_marketing'
        )
      )
    )
  );

create policy "Hotel teams update gallery media"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'hotel-public-media'
    and (
      public.is_general_manager((storage.foldername(name))[1]::uuid)
      or (
        (storage.foldername(name))[2] = 'gallery'
        and public.has_department_permission(
          (storage.foldername(name))[1]::uuid,
          'sales_marketing',
          'gallery.manage',
          'digital_marketing'
        )
      )
    )
  )
  with check (
    bucket_id = 'hotel-public-media'
    and (
      public.is_general_manager((storage.foldername(name))[1]::uuid)
      or (
        (storage.foldername(name))[2] = 'gallery'
        and public.has_department_permission(
          (storage.foldername(name))[1]::uuid,
          'sales_marketing',
          'gallery.manage',
          'digital_marketing'
        )
      )
    )
  );

create policy "Hotel teams delete gallery media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'hotel-public-media'
    and (
      public.is_general_manager((storage.foldername(name))[1]::uuid)
      or (
        (storage.foldername(name))[2] = 'gallery'
        and public.has_department_permission(
          (storage.foldername(name))[1]::uuid,
          'sales_marketing',
          'gallery.manage',
          'digital_marketing'
        )
        and not exists (
          select 1
          from public.hotel_gallery_items item
          where item.hotel_id = (storage.foldername(name))[1]::uuid
            and item.storage_path = name
            and (item.active or item.uploaded_by is distinct from auth.uid())
        )
      )
    )
  );
