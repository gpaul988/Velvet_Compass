create table if not exists public.hotel_news_posts (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  title text not null,
  slug text not null,
  edition text not null check (edition in ('weekly', 'monthly', 'yearly')),
  category text not null,
  excerpt text not null,
  body text not null,
  cover_image text not null default '/images/services/services-hero.jpg',
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'scheduled', 'published', 'rejected', 'archived')),
  publish_at timestamptz,
  published_at timestamptz,
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, slug),
  check (char_length(btrim(title)) between 5 and 140),
  check (char_length(btrim(category)) between 2 and 60),
  check (char_length(btrim(excerpt)) between 30 and 300),
  check (char_length(btrim(body)) between 100 and 20000),
  check (char_length(btrim(cover_image)) between 1 and 2048)
);

create index if not exists hotel_news_posts_publication_idx
  on public.hotel_news_posts (hotel_id, status, publish_at desc, published_at desc);
create index if not exists hotel_news_posts_edition_idx
  on public.hotel_news_posts (hotel_id, edition, status, publish_at desc);

alter table public.hotel_news_posts enable row level security;

create policy "Published hotel journal posts are public"
  on public.hotel_news_posts for select to anon, authenticated
  using (status = 'published' and published_at is not null and published_at <= now());

create policy "News editors and hotel leadership can view journal posts"
  on public.hotel_news_posts for select to authenticated
  using (
    public.has_completed_employee_onboarding(hotel_id, (select auth.uid()))
    and (
      public.is_general_manager(hotel_id)
      or public.has_department_permission(hotel_id, 'sales_marketing', 'news.manage')
    )
  );

revoke all on public.hotel_news_posts from anon, authenticated;
grant select (
  hotel_id, title, slug, edition, category, excerpt, body, cover_image, status, publish_at, published_at, created_at
) on public.hotel_news_posts to anon, authenticated;

comment on table public.hotel_news_posts is
  'Hotel journal articles with weekly, monthly, and annual editions; staff mutations are performed by the authenticated hotel API.';
