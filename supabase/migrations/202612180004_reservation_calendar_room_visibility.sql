create policy "Guest services reservation staff view room assignments"
  on public.rooms
  for select to authenticated
  using (
    public.has_department_permission(hotel_id, 'guest_services', 'reservations.view')
    or public.has_department_permission(hotel_id, 'guest_services', 'reservations.manage')
  );

create policy "Guest services reservation staff view room categories"
  on public.room_types
  for select to authenticated
  using (
    public.has_department_permission(hotel_id, 'guest_services', 'reservations.view')
    or public.has_department_permission(hotel_id, 'guest_services', 'reservations.manage')
  );
