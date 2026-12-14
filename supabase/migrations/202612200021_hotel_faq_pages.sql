create table if not exists public.hotel_faq_pages (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  eyebrow text not null default 'YOUR STAY, CONSIDERED',
  title text not null default 'Everything worth knowing.',
  accent text not null default 'worth knowing.',
  intro text not null default '',
  categories jsonb not null default '[]'::jsonb,
  active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id)
);

alter table public.hotel_faq_pages enable row level security;

create policy "Published hotel FAQs are publicly readable"
  on public.hotel_faq_pages for select
  using (active = true);

create policy "Hotel public content managers read FAQ drafts"
  on public.hotel_faq_pages for select to authenticated
  using (public.can_manage_hotel_public_content(hotel_id));

create policy "Hotel public content managers create FAQs"
  on public.hotel_faq_pages for insert to authenticated
  with check (public.can_manage_hotel_public_content(hotel_id));

create policy "Hotel public content managers update FAQs"
  on public.hotel_faq_pages for update to authenticated
  using (public.can_manage_hotel_public_content(hotel_id))
  with check (public.can_manage_hotel_public_content(hotel_id));

create or replace function public.validate_hotel_faq_page()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  category jsonb;
  faq_item jsonb;
  total_questions integer := 0;
  category_titles text[] := '{}';
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();

  if not public.can_manage_hotel_public_content(new.hotel_id) then
    raise exception 'Only the General Manager or hotel IT staff can manage public hotel FAQs';
  end if;
  if char_length(trim(new.eyebrow)) < 1 or char_length(new.eyebrow) > 70
    or char_length(trim(new.title)) < 1 or char_length(new.title) > 100
    or char_length(trim(new.accent)) < 1 or char_length(new.accent) > 60
    or char_length(trim(new.intro)) < 40 or char_length(new.intro) > 600
    or right(trim(new.title), char_length(trim(new.accent))) <> trim(new.accent) then
    raise exception 'Complete the FAQ page heading and introduction before saving';
  end if;
  if jsonb_typeof(new.categories) is distinct from 'array' then
    raise exception 'FAQ categories must be a list';
  end if;
  if jsonb_array_length(new.categories) < 5 or jsonb_array_length(new.categories) > 12 then
    raise exception 'Add between five and twelve FAQ categories';
  end if;

  for category in select value from jsonb_array_elements(new.categories)
  loop
    if jsonb_typeof(category) is distinct from 'object'
      or jsonb_typeof(category -> 'title') is distinct from 'string'
      or jsonb_typeof(category -> 'description') is distinct from 'string'
      or jsonb_typeof(category -> 'items') is distinct from 'array' then
      raise exception 'Each FAQ category needs a title, description, and question list';
    end if;
    if char_length(trim(category ->> 'title')) < 2 or char_length(category ->> 'title') > 80
      or char_length(trim(category ->> 'description')) < 10 or char_length(category ->> 'description') > 180 then
      raise exception 'Keep FAQ category titles under 80 characters and descriptions between 10 and 180 characters';
    end if;
    if lower(trim(category ->> 'title')) = any(category_titles) then
      raise exception 'FAQ category titles must be unique';
    end if;
    category_titles := array_append(category_titles, lower(trim(category ->> 'title')));
    if jsonb_array_length(category -> 'items') < 2 or jsonb_array_length(category -> 'items') > 12 then
      raise exception 'Each FAQ category needs between two and twelve questions';
    end if;

    for faq_item in select value from jsonb_array_elements(category -> 'items')
    loop
      if jsonb_typeof(faq_item) is distinct from 'object'
        or jsonb_typeof(faq_item -> 'question') is distinct from 'string'
        or jsonb_typeof(faq_item -> 'answer') is distinct from 'string'
        or char_length(trim(faq_item ->> 'question')) < 8
        or char_length(faq_item ->> 'question') > 180
        or char_length(trim(faq_item ->> 'answer')) < 20
        or char_length(faq_item ->> 'answer') > 1600 then
        raise exception 'Each FAQ needs a clear question (8–180 characters) and answer (20–1,600 characters)';
      end if;
      total_questions := total_questions + 1;
    end loop;
  end loop;

  if total_questions < 15 or total_questions > 80 then
    raise exception 'Add between 15 and 80 hotel questions across your FAQ categories';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_hotel_faq_page on public.hotel_faq_pages;
create trigger validate_hotel_faq_page
  before insert or update on public.hotel_faq_pages
  for each row execute function public.validate_hotel_faq_page();

grant select (hotel_id, eyebrow, title, accent, intro, categories, active)
  on public.hotel_faq_pages to anon;
grant select, insert, update on public.hotel_faq_pages to authenticated;
