create table vest_washes (
  group_id text not null references groups (id),
  player_id text not null references players (id),
  created_at timestamptz not null default now(),
  primary key (group_id, player_id)
);

create index vest_washes_group_created_idx on vest_washes (group_id, created_at);
