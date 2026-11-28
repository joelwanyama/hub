-- Clean-room Postgres / Supabase schema for Hub (video hub)
-- Compatible with Supabase Auth (`auth.users`) and Row Level Security.

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null check (char_length(name) between 1 and 24),
  avatar_key text not null default 'crimson',
  is_kids boolean not null default false,
  autoplay_next boolean not null default true,
  autoplay_previews boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_profiles_user_id on profiles (user_id);

create table if not exists titles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null check (kind in ('film', 'series')),
  title text not null,
  tagline text not null default '',
  synopsis text not null,
  release_year int not null,
  maturity_rating text not null check (maturity_rating in ('G', 'PG', 'PG-13', 'TV-14', 'TV-MA', 'R')),
  duration_sec int not null check (duration_sec > 0),
  quality_badge text not null default '4K' check (quality_badge in ('4K', 'HD')),
  audio_badge text not null default 'Spatial',
  match_score int not null default 96 check (match_score between 50 and 99),
  genres text[] not null default '{}',
  cast_list text[] not null default '{}',
  creators text[] not null default '{}',
  backdrop_url text not null,
  poster_url text not null,
  preview_video_url text not null,
  intro_start_sec int not null default 2,
  intro_end_sec int not null default 9,
  credits_start_sec int not null default 22,
  top10_rank int check (top10_rank between 1 and 10),
  is_featured_hero boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_titles_kind on titles (kind);
create index if not exists idx_titles_genres on titles using gin (genres);

create table if not exists episodes (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references titles(id) on delete cascade,
  season_number int not null check (season_number >= 1),
  episode_number int not null check (episode_number >= 1),
  name text not null,
  synopsis text not null,
  duration_sec int not null check (duration_sec > 0),
  thumbnail_url text not null,
  video_url text not null,
  subtitle_tracks jsonb not null default '[]',
  intro_start_sec int not null default 2,
  intro_end_sec int not null default 9,
  credits_start_sec int not null default 22,
  created_at timestamptz not null default now(),
  unique (title_id, season_number, episode_number)
);
create index if not exists idx_episodes_title_season on episodes (title_id, season_number, episode_number);

create table if not exists watch_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  title_id uuid not null references titles(id) on delete cascade,
  episode_id uuid references episodes(id) on delete set null,
  position_sec int not null default 0 check (position_sec >= 0),
  duration_sec int not null check (duration_sec > 0),
  updated_at timestamptz not null default now(),
  unique (profile_id, title_id)
);
create index if not exists idx_watch_entries_profile_updated on watch_entries (profile_id, updated_at desc);

create table if not exists my_list_items (
  profile_id uuid not null references profiles(id) on delete cascade,
  title_id uuid not null references titles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (profile_id, title_id)
);

create table if not exists ratings (
  profile_id uuid not null references profiles(id) on delete cascade,
  title_id uuid not null references titles(id) on delete cascade,
  sentiment text not null check (sentiment in ('up', 'double_up', 'down')),
  updated_at timestamptz not null default now(),
  primary key (profile_id, title_id)
);

-- RLS Policies (when connected to Supabase Auth)
alter table profiles enable row level security;
alter table watch_entries enable row level security;
alter table my_list_items enable row level security;
alter table ratings enable row level security;
alter table titles enable row level security;
alter table episodes enable row level security;

create policy "Catalog titles readable" on titles for select using (true);
create policy "Catalog episodes readable" on episodes for select using (true);
create policy "Owner manages profiles" on profiles for all using (auth.uid() = user_id);
create policy "Owner manages watch entries" on watch_entries for all using (
  exists (select 1 from profiles p where p.id = watch_entries.profile_id and p.user_id = auth.uid())
);
create policy "Owner manages my list" on my_list_items for all using (
  exists (select 1 from profiles p where p.id = my_list_items.profile_id and p.user_id = auth.uid())
);
create policy "Owner manages ratings" on ratings for all using (
  exists (select 1 from profiles p where p.id = ratings.profile_id and p.user_id = auth.uid())
);
