alter table public.service_requests
  add column if not exists hold_reason text,
  add column if not exists completion_notes text,
  add column if not exists completion_photo_path text,
  add column if not exists escalated_at timestamptz,
  add column if not exists escalation_reason text,
  add column if not exists cancellation_reason text,
  add column if not exists folio_posting_reference text;

alter table public.service_requests
  add constraint service_requests_hold_reason_check
    check (hold_reason is null or char_length(hold_reason) <= 500),
  add constraint service_requests_completion_notes_check
    check (completion_notes is null or char_length(completion_notes) <= 2000),
  add constraint service_requests_escalation_reason_check
    check (escalation_reason is null or char_length(escalation_reason) <= 1000),
  add constraint service_requests_cancellation_reason_check
    check (cancellation_reason is null or char_length(cancellation_reason) <= 1000);

create table public.service_request_shift_handover_notes (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  department text not null,
  author_id uuid not null references public.profiles(id) on delete restrict,
  shift_label text not null check (char_length(btrim(shift_label)) between 1 and 80),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  check (department in (
    'housekeeping', 'guest_services', 'event_planning', 'sales_marketing',
    'food_preparation', 'food_beverage', 'purchasing', 'accounts', 'security',
    'information_technology', 'maintenance', 'human_resources', 'spa_wellness'
  ))
);

create index service_request_shift_handover_department_idx
  on public.service_request_shift_handover_notes (hotel_id, department, created_at desc);

alter table public.service_request_shift_handover_notes enable row level security;
revoke all on public.service_request_shift_handover_notes from anon, authenticated;
grant select, insert on public.service_request_shift_handover_notes to authenticated;

create policy "Hotel teams can view their shift handovers"
  on public.service_request_shift_handover_notes for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, department, 'requests.view')
  );

create policy "Hotel teams can add their shift handovers"
  on public.service_request_shift_handover_notes for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (
      public.is_general_manager(hotel_id)
      or public.has_department_permission(hotel_id, department, 'requests.manage')
    )
  );

create table public.service_request_folio_postings (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  service_request_id uuid not null unique references public.service_requests(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  description text not null check (char_length(btrim(description)) between 1 and 500),
  status text not null check (status in ('pending', 'posted', 'failed')),
  provider_reference text,
  last_error text check (last_error is null or char_length(last_error) <= 500),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_request_folio_postings enable row level security;
revoke all on public.service_request_folio_postings from anon, authenticated;

create or replace function public.finalize_service_request_folio_posting(
  target_request_id uuid,
  target_hotel_id uuid,
  target_amount numeric,
  target_currency text,
  target_description text,
  target_provider_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.service_requests
  set charge_amount = target_amount,
      charge_currency = target_currency,
      charge_posted_to_folio = true,
      folio_posting_reference = target_provider_reference
  where id = target_request_id
    and hotel_id = target_hotel_id
    and status = 'completed';

  if not found then
    raise exception 'The completed service request could not be updated with its folio charge.';
  end if;

  update public.service_request_folio_postings
  set status = 'posted',
      provider_reference = target_provider_reference,
      last_error = null,
      updated_at = now()
  where service_request_id = target_request_id
    and hotel_id = target_hotel_id
    and status = 'pending'
    and amount = target_amount
    and currency = target_currency
    and description = target_description;

  if not found then
    raise exception 'The matching pending folio posting could not be finalized.';
  end if;
end;
$$;

revoke all on function public.finalize_service_request_folio_posting(uuid, uuid, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.finalize_service_request_folio_posting(uuid, uuid, numeric, text, text, text) to service_role;

create or replace function public.sync_linked_service_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  root_id uuid;
  root_status public.service_request_status;
  next_status public.service_request_status;
begin
  if new.parent_request_id is null
    and new.status = 'cancelled'
    and old.status is distinct from new.status then
    update public.service_requests
    set status = 'cancelled',
        last_actor_id = new.last_actor_id
    where parent_request_id = new.id
      and status not in ('completed', 'cancelled');
    return new;
  end if;

  root_id := coalesce(new.parent_request_id, new.id);
  select request.status into root_status
  from public.service_requests request
  where request.id = root_id;

  if root_status is null or root_status = 'cancelled' then return new; end if;

  if exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'in_progress'
  ) then
    next_status := 'in_progress';
  elsif exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'on_hold'
  ) then
    next_status := 'on_hold';
  elsif exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'assigned'
  ) then
    next_status := 'assigned';
  elsif exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'accepted'
  ) then
    next_status := 'accepted';
  elsif exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status = 'new'
  ) then
    if root_status = 'completed' then
      next_status := 'in_progress';
    else
      return new;
    end if;
  elsif not exists (
    select 1 from public.service_requests request
    where (request.id = root_id or request.parent_request_id = root_id)
      and request.status not in ('completed', 'cancelled')
  ) then
    next_status := 'completed';
  else
    return new;
  end if;

  if root_status is distinct from next_status then
    update public.service_requests
    set status = next_status,
        completed_at = case when next_status = 'completed' then coalesce(completed_at, now()) else null end,
        closed_at = case when next_status = 'completed' then coalesce(closed_at, now()) else null end,
        last_actor_id = new.last_actor_id
    where id = root_id;
  end if;
  return new;
end;
$$;
