alter table public.hotel_career_openings
  add column required_skills text[] not null default '{}',
  add column minimum_experience_years integer not null default 0
    check (minimum_experience_years between 0 and 50);

alter table public.hotel_career_openings
  add constraint hotel_career_openings_hotel_id_id_unique unique (hotel_id, id);

alter table public.hotel_career_applications
  drop constraint if exists hotel_career_applications_opening_id_fkey,
  alter column opening_id drop not null,
  add column candidate_type text not null default 'application'
    check (candidate_type in ('application', 'introduction')),
  add column desired_role text not null default '',
  add column candidate_location text not null default '',
  add column skills text[] not null default '{}',
  add column years_experience integer not null default 0
    check (years_experience between 0 and 60),
  add column education text not null default '',
  add column availability_date date,
  add column cover_letter text not null default '',
  add column resume_path text;

alter table public.hotel_career_applications
  add constraint hotel_career_application_opening_same_hotel_fk
  foreign key (hotel_id, opening_id)
  references public.hotel_career_openings(hotel_id, id)
  on delete restrict;

create index hotel_career_introductions_idx
  on public.hotel_career_applications (hotel_id, candidate_type, created_at desc);

revoke all on public.hotel_career_openings, public.hotel_career_applications from public, anon, authenticated;
grant select on public.hotel_career_openings to anon, authenticated;
grant insert, update, delete on public.hotel_career_openings to authenticated;
grant select, update on public.hotel_career_applications to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('career-resumes', 'career-resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "HR and GM view career resumes" on storage.objects;
create policy "HR and GM view career resumes" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'career-resumes'
    and (
      public.is_general_manager((storage.foldername(name))[1]::uuid)
      or public.has_department_permission((storage.foldername(name))[1]::uuid, 'human_resources', 'hr.accounts.create')
    )
  );
