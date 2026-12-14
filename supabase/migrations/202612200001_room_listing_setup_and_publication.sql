alter table public.room_types
  alter column active set default false,
  add column if not exists check_in_details text not null default '',
  add column if not exists check_out_details text not null default '',
  add column if not exists arrival_instructions text not null default '',
  add column if not exists pet_policy text not null default '',
  add column if not exists children_policy text not null default '';

create or replace function public.validate_room_listing_publication()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.active then
    if char_length(btrim(new.description)) < 40 then
      raise exception 'Add a room description of at least 40 characters before publishing.'
        using errcode = '22023';
    end if;

    if cardinality(new.image_paths) < 6
      or exists (
        select 1
        from unnest(new.image_paths) as submitted(image_path)
        where image_path is null
          or char_length(btrim(image_path)) > 2048
          or not (btrim(image_path) ~ '^https://[^[:space:]]+$' or btrim(image_path) ~ '^/[^/[:space:]][^[:space:]]*$')
      )
      or (select count(distinct lower(btrim(image_path))) from unnest(new.image_paths) as submitted(image_path)) <> cardinality(new.image_paths) then
      raise exception 'Add at least six unique, valid public image URLs or site paths before publishing.'
        using errcode = '22023';
    end if;

    if cardinality(new.amenities) < 1 then
      raise exception 'Add at least one room amenity before publishing.'
        using errcode = '22023';
    end if;

    if char_length(btrim(new.check_in_details)) = 0
      or char_length(btrim(new.check_out_details)) = 0
      or char_length(btrim(new.arrival_instructions)) = 0
      or char_length(btrim(new.pet_policy)) = 0
      or char_length(btrim(new.children_policy)) = 0 then
      raise exception 'Complete check-in, check-out, arrival, pet, and child policies before publishing.'
        using errcode = '22023';
    end if;

    if char_length(new.check_in_details) > 500
      or char_length(new.check_out_details) > 500
      or char_length(new.arrival_instructions) > 1000
      or char_length(new.pet_policy) > 500
      or char_length(new.children_policy) > 500 then
      raise exception 'One or more room policy details exceed the allowed length.'
        using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_room_listing_publication on public.room_types;
create trigger validate_room_listing_publication
  before insert
  on public.room_types
  for each row execute function public.validate_room_listing_publication();

drop trigger if exists validate_room_listing_publication_update on public.room_types;
create trigger validate_room_listing_publication_update
  before update of active, description, image_paths, amenities,
    check_in_details, check_out_details, arrival_instructions, pet_policy, children_policy
  on public.room_types
  for each row execute function public.validate_room_listing_publication();

create or replace function public.create_hotel_room_listing_draft(
  target_hotel_id uuid,
  room_name text,
  room_description text,
  room_max_guests smallint,
  room_base_rate numeric,
  room_currency char(3),
  room_amenities text[],
  room_numbers text[],
  room_image_paths text[],
  room_check_in_details text,
  room_check_out_details text,
  room_arrival_instructions text,
  room_pet_policy text,
  room_children_policy text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_room_type_id uuid;
begin
  if not public.is_general_manager(target_hotel_id) then
    raise exception 'Only the hotel general manager can configure room listings.'
      using errcode = '42501';
  end if;

  select public.create_hotel_room_inventory(
    target_hotel_id, room_name, room_description, room_max_guests, room_base_rate,
    room_currency, room_amenities, room_numbers
  ) into new_room_type_id;

  update public.room_types
  set image_paths = coalesce(room_image_paths, '{}'),
      check_in_details = coalesce(room_check_in_details, ''),
      check_out_details = coalesce(room_check_out_details, ''),
      arrival_instructions = coalesce(room_arrival_instructions, ''),
      pet_policy = coalesce(room_pet_policy, ''),
      children_policy = coalesce(room_children_policy, '')
  where id = new_room_type_id and hotel_id = target_hotel_id and not active;

  if not found then
    raise exception 'The room listing draft could not be configured.'
      using errcode = 'P0001';
  end if;

  return new_room_type_id;
end;
$$;

create or replace function public.publish_room_listing(target_room_type_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_hotel_id uuid;
begin
  select hotel_id into target_hotel_id
  from public.room_types
  where id = target_room_type_id
  for update;

  if target_hotel_id is null or not public.is_general_manager(target_hotel_id) then
    raise exception 'Only the hotel general manager can publish a room listing.'
      using errcode = '42501';
  end if;

  update public.room_types
  set active = true
  where id = target_room_type_id;
end;
$$;

revoke all on function public.publish_room_listing(uuid) from public, anon;
revoke all on function public.create_hotel_room_listing_draft(uuid, text, text, smallint, numeric, char, text[], text[], text[], text, text, text, text, text) from public, anon;
grant execute on function public.create_hotel_room_listing_draft(uuid, text, text, smallint, numeric, char, text[], text[], text[], text, text, text, text, text) to authenticated;
grant execute on function public.publish_room_listing(uuid) to authenticated;
