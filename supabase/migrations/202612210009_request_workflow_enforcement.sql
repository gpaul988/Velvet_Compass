alter table public.service_requests
  add column if not exists confirmed_at timestamptz,
  add column if not exists assigned_at timestamptz,
  add column if not exists rescheduled_at timestamptz,
  add column if not exists rejected_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists on_hold_at timestamptz,
  add column if not exists rejection_reason text,
  add column if not exists alternative_offer text,
  add column if not exists reschedule_reason text;

alter table public.service_requests
  add constraint service_requests_rejection_reason_check
    check (rejection_reason is null or char_length(rejection_reason) <= 1000),
  add constraint service_requests_alternative_offer_check
    check (alternative_offer is null or char_length(alternative_offer) <= 1000),
  add constraint service_requests_reschedule_reason_check
    check (reschedule_reason is null or char_length(reschedule_reason) <= 1000);

create table public.service_request_staff_notifications (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  service_request_id uuid not null references public.service_requests(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index service_request_staff_notifications_recipient_idx
  on public.service_request_staff_notifications (recipient_id, hotel_id, created_at desc);

alter table public.service_request_staff_notifications enable row level security;
revoke all on public.service_request_staff_notifications from anon, authenticated;

create or replace function public.enforce_service_request_workflow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  transition_allowed boolean := false;
begin
  if new.status is not distinct from old.status then return new; end if;

  -- Linked-task aggregation updates its parent from a nested trigger.
  if pg_trigger_depth() > 1 then
    if new.status::text = 'accepted' then new.acknowledged_at := coalesce(new.acknowledged_at, now()); end if;
    if new.status::text = 'assigned' then new.assigned_at := coalesce(new.assigned_at, now()); end if;
    if new.status::text = 'in_progress' then new.started_at := coalesce(new.started_at, now()); end if;
    if new.status::text = 'rescheduled' then new.rescheduled_at := coalesce(new.rescheduled_at, now()); end if;
    if new.status::text = 'rejected' then new.rejected_at := coalesce(new.rejected_at, now()); end if;
    if new.status::text = 'cancelled' then new.cancelled_at := coalesce(new.cancelled_at, now()); end if;
    if new.status::text = 'completed' then new.completed_at := coalesce(new.completed_at, now()); end if;
    if new.status::text = 'confirmed_by_guest' then new.confirmed_at := coalesce(new.confirmed_at, now()); end if;
    if new.status::text = 'closed' then new.closed_at := coalesce(new.closed_at, now()); end if;
    if new.status::text = 'on_hold' then new.on_hold_at := coalesce(new.on_hold_at, now()); end if;
    if new.status::text = 'escalated' then new.escalated_at := coalesce(new.escalated_at, now()); end if;
    return new;
  end if;

  transition_allowed := case old.status::text
    when 'new' then new.status::text in ('accepted', 'cancelled', 'rejected', 'rescheduled', 'escalated')
    when 'accepted' then new.status::text in ('assigned', 'on_hold', 'cancelled', 'rejected', 'rescheduled', 'escalated')
    when 'assigned' then new.status::text in ('in_progress', 'on_hold', 'cancelled', 'rejected', 'rescheduled', 'escalated')
    when 'in_progress' then new.status::text in ('on_hold', 'completed', 'cancelled', 'rejected', 'rescheduled', 'escalated')
    when 'on_hold' then new.status::text in ('assigned', 'in_progress', 'cancelled', 'rejected', 'rescheduled', 'escalated')
    when 'rescheduled' then new.status::text in ('accepted', 'assigned', 'in_progress', 'on_hold', 'cancelled', 'rejected', 'escalated')
    when 'escalated' then new.status::text in ('accepted', 'assigned', 'in_progress', 'on_hold', 'cancelled', 'rejected', 'rescheduled')
    when 'completed' then new.status::text = 'confirmed_by_guest'
    when 'confirmed_by_guest' then new.status::text = 'closed'
    else false
  end;

  if not transition_allowed then
    raise exception 'Invalid service request transition from % to %.', old.status, new.status
      using errcode = '23514';
  end if;

  if new.status::text in ('assigned', 'in_progress') and new.assigned_to is null then
    raise exception 'Assign a team member before moving a request to Assigned.'
      using errcode = '23514';
  end if;
  if new.status::text = 'accepted' then
    new.acknowledged_at := coalesce(new.acknowledged_at, now());
  end if;
  if new.status::text = 'on_hold'
    and (new.hold_reason is null or char_length(btrim(new.hold_reason)) < 3) then
    raise exception 'A reason is required to put a request on hold.'
      using errcode = '23514';
  end if;
  if new.status::text = 'escalated'
    and (new.escalation_reason is null or char_length(btrim(new.escalation_reason)) < 3) then
    raise exception 'An escalation reason is required.'
      using errcode = '23514';
  end if;
  if new.status::text = 'cancelled'
    and (new.cancellation_reason is null or char_length(btrim(new.cancellation_reason)) < 3) then
    raise exception 'A cancellation reason is required.'
      using errcode = '23514';
  end if;
  if new.status::text = 'rejected'
    and (new.rejection_reason is null or char_length(btrim(new.rejection_reason)) < 3
      or new.alternative_offer is null or char_length(btrim(new.alternative_offer)) < 3) then
    raise exception 'A rejection reason and alternative offer are required.'
      using errcode = '23514';
  end if;
  if new.status::text = 'rescheduled'
    and (new.requested_for is null or new.requested_for <= now()
      or new.requested_for_asap or new.reschedule_reason is null
      or char_length(btrim(new.reschedule_reason)) < 3) then
    raise exception 'A future time and reason are required to reschedule a request.'
      using errcode = '23514';
  end if;
  if new.status::text = 'completed' and old.status::text <> 'in_progress' then
    raise exception 'Start work before completing a request.'
      using errcode = '23514';
  end if;
  if new.status::text = 'confirmed_by_guest' then
    if pg_trigger_depth() = 1 and new.last_actor_id is distinct from new.guest_id then
      raise exception 'Only the guest can confirm completed service.'
        using errcode = '42501';
    end if;
    new.confirmed_at := coalesce(new.confirmed_at, now());
  end if;
  if new.status::text = 'assigned' then
    new.assigned_at := coalesce(new.assigned_at, now());
  end if;
  if new.status::text = 'rescheduled' then
    new.rescheduled_at := coalesce(new.rescheduled_at, now());
  end if;
  if new.status::text = 'rejected' then
    new.rejected_at := coalesce(new.rejected_at, now());
  end if;
  if new.status::text = 'cancelled' then
    new.cancelled_at := coalesce(new.cancelled_at, now());
  end if;
  if new.status::text = 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  if new.status::text = 'closed' then
    new.closed_at := coalesce(new.closed_at, now());
  end if;
  if new.status::text = 'on_hold' then
    new.on_hold_at := coalesce(new.on_hold_at, now());
  end if;
  if new.status::text = 'escalated' then
    new.escalated_at := coalesce(new.escalated_at, now());
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_service_request_workflow() from public, anon, authenticated;

create trigger service_requests_enforce_workflow
  before update of status on public.service_requests
  for each row execute function public.enforce_service_request_workflow();

create or replace function public.notify_guest_of_service_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  status_label text := case new.status::text
    when 'new' then 'Submitted'
    when 'accepted' then 'Acknowledged'
    when 'in_progress' then 'In Progress'
    when 'on_hold' then 'On Hold'
    when 'confirmed_by_guest' then 'Confirmed by Guest'
    else initcap(replace(new.status::text, '_', ' '))
  end;
  notification_body text;
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    notification_body := case new.status::text
      when 'new' then 'Your request ' || new.reference_number || ' has been submitted to the hotel team.'
      when 'rejected' then new.title || ' could not be completed. ' || coalesce(new.alternative_offer, 'The hotel team will contact you with another option.')
      when 'rescheduled' then new.title || ' has been rescheduled for ' || to_char(new.requested_for, 'Mon DD, YYYY at HH12:MI AM') || '.'
      when 'cancelled' then new.title || ' was cancelled. ' || coalesce(new.cancellation_reason, '')
      when 'escalated' then new.title || ' has been escalated to a hotel manager for priority attention.'
      when 'on_hold' then new.title || ' is on hold. ' || coalesce(new.hold_reason, '')
      when 'completed' then new.title || ' is complete. Please confirm the service in your guest portal.'
      when 'confirmed_by_guest' then new.title || ' was confirmed by you and is awaiting hotel closure.'
      when 'closed' then new.title || ' is now closed. Thank you for staying with us.'
      else new.title || ' is now ' || status_label || '.'
    end;

    insert into public.guest_notifications (profile_id, reservation_id, notification_type, title, body)
    values (
      new.guest_id,
      new.reservation_id,
      'service_request_status',
      'Request ' || lower(status_label),
      btrim(notification_body)
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_staff_of_service_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  status_label text := case new.status::text
    when 'new' then 'Submitted'
    when 'accepted' then 'Acknowledged'
    when 'in_progress' then 'In Progress'
    when 'on_hold' then 'On Hold'
    when 'confirmed_by_guest' then 'Confirmed by Guest'
    else initcap(replace(new.status::text, '_', ' '))
  end;
  notification_body text := new.reference_number || ' · ' || new.title || ' is now ' || status_label || '.';
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.service_request_staff_notifications (
      hotel_id, service_request_id, recipient_id, title, body
    )
    select new.hotel_id, new.id, member.user_id,
      'Request ' || lower(status_label), notification_body
    from public.hotel_members member
    where member.hotel_id = new.hotel_id
      and member.active
      and (
        member.department = new.department
        or member.access_level in ('general_manager', 'managing_director')
      )
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists service_request_guest_status_notification on public.service_requests;
create trigger service_request_guest_status_notification
  after insert or update on public.service_requests
  for each row execute function public.notify_guest_of_service_request_update();

drop trigger if exists service_request_staff_status_notification on public.service_requests;

revoke all on function public.notify_staff_of_service_request_update() from public, anon, authenticated;

create trigger service_request_staff_status_notification
  after insert or update on public.service_requests
  for each row execute function public.notify_staff_of_service_request_update();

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
        cancellation_reason = coalesce(new.cancellation_reason, cancellation_reason),
        last_actor_id = new.last_actor_id
    where parent_request_id = new.id
      and status not in ('completed', 'cancelled', 'rejected', 'confirmed_by_guest', 'closed');
    return new;
  end if;

  root_id := coalesce(new.parent_request_id, new.id);
  select request.status into root_status
  from public.service_requests request
  where request.id = root_id;

  if root_status is null or root_status in ('cancelled', 'rejected', 'confirmed_by_guest', 'closed')
    or not exists (
      select 1 from public.service_requests request
      where request.parent_request_id = root_id
    ) then
    return new;
  end if;

  if exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'in_progress'
  ) then
    next_status := 'in_progress';
  elsif exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'on_hold'
  ) then
    next_status := 'on_hold';
  elsif exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'escalated'
  ) then
    next_status := 'escalated';
  elsif exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'assigned'
  ) then
    next_status := 'assigned';
  elsif exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'accepted'
  ) then
    next_status := 'accepted';
  elsif exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'new'
  ) then
    if root_status = 'completed' then
      next_status := 'in_progress';
    else
      return new;
    end if;
  elsif not exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id
      and request.status not in ('rescheduled', 'completed', 'cancelled', 'rejected')
  ) and exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'rescheduled'
  ) then
    next_status := 'rescheduled';
  elsif not exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id
      and request.status not in ('completed', 'cancelled', 'rejected')
  ) and exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id and request.status = 'rejected'
  ) then
    next_status := 'rejected';
  elsif not exists (
    select 1 from public.service_requests request
    where request.parent_request_id = root_id
      and request.status not in ('completed', 'cancelled')
  ) then
    next_status := case
      when exists (
        select 1 from public.service_requests request
        where request.parent_request_id = root_id and request.status = 'cancelled'
      ) and not exists (
        select 1 from public.service_requests request
        where request.parent_request_id = root_id and request.status <> 'cancelled'
      ) then 'cancelled'::public.service_request_status
      else 'completed'::public.service_request_status
    end;
  else
    return new;
  end if;

  if root_status is distinct from next_status then
    update public.service_requests
    set status = next_status,
        acknowledged_at = case when next_status = 'accepted' then coalesce(acknowledged_at, now()) else acknowledged_at end,
        assigned_at = case when next_status = 'assigned' then coalesce(assigned_at, now()) else assigned_at end,
        started_at = case when next_status = 'in_progress' then coalesce(started_at, now()) else started_at end,
        on_hold_at = case when next_status = 'on_hold' then coalesce(on_hold_at, now()) else on_hold_at end,
        escalated_at = case when next_status = 'escalated' then coalesce(escalated_at, now()) else escalated_at end,
        rescheduled_at = case when next_status = 'rescheduled' then coalesce(rescheduled_at, now()) else rescheduled_at end,
        rejected_at = case when next_status = 'rejected' then coalesce(rejected_at, now()) else rejected_at end,
        cancelled_at = case when next_status = 'cancelled' then coalesce(cancelled_at, now()) else cancelled_at end,
        completed_at = case when next_status = 'completed' then coalesce(completed_at, now()) else completed_at end,
        hold_reason = case when next_status = 'on_hold' then (
          select request.hold_reason from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'on_hold'
          order by request.updated_at desc limit 1
        ) else hold_reason end,
        escalation_reason = case when next_status = 'escalated' then (
          select request.escalation_reason from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'escalated'
          order by request.escalated_at desc nulls last limit 1
        ) else escalation_reason end,
        requested_for = case when next_status = 'rescheduled' then (
          select request.requested_for from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'rescheduled'
          order by request.requested_for limit 1
        ) else requested_for end,
        requested_for_asap = case when next_status = 'rescheduled' then false else requested_for_asap end,
        reschedule_reason = case when next_status = 'rescheduled' then (
          select request.reschedule_reason from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'rescheduled'
          order by request.requested_for limit 1
        ) else reschedule_reason end,
        rejection_reason = case when next_status = 'rejected' then (
          select request.rejection_reason from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'rejected'
          order by request.rejected_at desc nulls last limit 1
        ) else rejection_reason end,
        alternative_offer = case when next_status = 'rejected' then (
          select request.alternative_offer from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'rejected'
          order by request.rejected_at desc nulls last limit 1
        ) else alternative_offer end,
        cancellation_reason = case when next_status = 'cancelled' then (
          select request.cancellation_reason from public.service_requests request
          where request.parent_request_id = root_id and request.status = 'cancelled'
          order by request.cancelled_at desc nulls last limit 1
        ) else cancellation_reason end,
        closed_at = case when next_status = 'closed' then coalesce(closed_at, now()) else closed_at end,
        last_actor_id = new.last_actor_id
    where id = root_id;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_linked_service_request_status() from public, anon, authenticated;
