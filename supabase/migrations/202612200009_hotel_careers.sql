create table public.hotel_career_openings (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  location text not null default '' check (char_length(location) <= 120),
  employment_type text not null check (employment_type in ('Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship')),
  description text not null check (char_length(btrim(description)) between 40 and 3000),
  active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index hotel_career_openings_public_idx
  on public.hotel_career_openings (hotel_id, active, updated_at desc);

alter table public.hotel_career_openings enable row level security;

create policy "Published hotel career openings are public"
  on public.hotel_career_openings for select
  using (
    active = true
    and exists (
      select 1 from public.hotels h
      where h.id = hotel_id and h.published = true
    )
  );
create policy "GM and HR manage hotel career openings"
  on public.hotel_career_openings for all to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.accounts.create')
  )
  with check (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.accounts.create')
  );

create table public.hotel_career_applications (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  opening_id uuid not null references public.hotel_career_openings(id) on delete restrict,
  applicant_name text not null check (char_length(btrim(applicant_name)) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 40),
  experience_summary text not null check (char_length(btrim(experience_summary)) between 20 and 2000),
  consent_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'reviewing', 'declined', 'closed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

create index hotel_career_applications_hr_idx
  on public.hotel_career_applications (hotel_id, status, created_at desc);

alter table public.hotel_career_applications enable row level security;

create policy "GM and HR review hotel career applications"
  on public.hotel_career_applications for select to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.accounts.create')
  );
create policy "GM and HR update hotel career applications"
  on public.hotel_career_applications for update to authenticated
  using (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.accounts.create')
  )
  with check (
    public.is_general_manager(hotel_id)
    or public.has_department_permission(hotel_id, 'human_resources', 'hr.accounts.create')
  );

grant select on public.hotel_career_openings to anon, authenticated;
grant insert, update, delete on public.hotel_career_openings to authenticated;
grant select, update on public.hotel_career_applications to authenticated;
