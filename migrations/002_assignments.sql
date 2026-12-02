create table assignments (
  match_id text not null references matches (id),
  player_id text not null references players (id),
  team smallint not null,
  primary key (match_id, player_id)
);
