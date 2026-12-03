create table public.boards (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  me jsonb not null,
  twin jsonb not null,
  card jsonb,
  music jsonb,
  link text not null check (link ~ '^https://open\.spotify\.com/(user|playlist)/[^/?#\s]+$'),
  paper text not null default 'lime',
  me_key text not null,
  twin_key text not null,
  city_key text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days'
);
create index boards_me_key on public.boards (me_key);
create index boards_twin_key on public.boards (twin_key);
create index boards_created on public.boards (created_at desc);
create index boards_expires on public.boards (expires_at);

create table public.pairs (
  from_id uuid not null references public.boards on delete cascade,
  to_id uuid not null references public.boards on delete cascade,
  consented boolean not null default false,
  song_right boolean,
  primary key (from_id, to_id)
);
create index pairs_to on public.pairs (to_id);

create table public.reports (
  board_id uuid not null references public.boards on delete cascade,
  reporter text not null,
  created_at timestamptz not null default now(),
  primary key (board_id, reporter)
);

create table public.events (
  id bigint generated always as identity primary key,
  who text not null,
  action text not null,
  at timestamptz not null default now()
);
create index events_lookup on public.events (who, action, at);
create index events_at on public.events (at);

-- No policies on purpose: only the server function can touch these tables.
alter table public.boards enable row level security;
alter table public.pairs enable row level security;
alter table public.reports enable row level security;
alter table public.events enable row level security;
revoke all on public.boards, public.pairs, public.reports, public.events from anon, authenticated;
grant select, insert, update, delete on public.boards, public.pairs, public.reports, public.events to service_role;
