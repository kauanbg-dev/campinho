create table penalties (
  id text primary key,
  match_id text not null references matches (id),
  player_id text not null references players (id),
  team smallint not null,
  scored boolean not null,
  created_at timestamptz not null default now()
);

create index penalties_match_created_idx on penalties (match_id, created_at);
