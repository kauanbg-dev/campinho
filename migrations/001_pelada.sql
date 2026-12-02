create table groups (
  id text primary key,
  code text not null unique,
  name text not null,
  place text not null default '',
  weekday smallint not null,
  kickoff text not null,
  max_players integer not null default 12,
  created_at timestamptz not null default now()
);

create table players (
  id text primary key,
  group_id text not null references groups (id),
  name text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

create index players_group_idx on players (group_id);

create unique index players_group_name_idx on players (group_id, lower(name));

create table matches (
  id text primary key,
  group_id text not null references groups (id),
  played_on text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  unique (group_id, played_on)
);

create index matches_group_idx on matches (group_id, status);

create table rsvps (
  match_id text not null references matches (id),
  player_id text not null references players (id),
  status text not null,
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id)
);

create table goals (
  id text primary key,
  match_id text not null references matches (id),
  player_id text not null references players (id),
  created_at timestamptz not null default now()
);

create index goals_match_idx on goals (match_id);
