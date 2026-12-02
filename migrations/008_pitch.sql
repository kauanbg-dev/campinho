alter table matches add column playing_home smallint;
alter table matches add column playing_away smallint;
alter table matches add column pitch_started_at timestamptz;

create table partidas (
  id text primary key,
  match_id text not null references matches (id),
  home_team smallint not null,
  away_team smallint not null,
  home_goals integer not null,
  away_goals integer not null,
  winner smallint,
  created_at timestamptz not null default now()
);

create index partidas_match_idx on partidas (match_id, created_at);
