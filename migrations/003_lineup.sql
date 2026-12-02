alter table groups add column line_size integer not null default 5;
alter table groups add column owner_id text;
alter table groups add column colors text not null default '#1b5e34,#2458a6,#1c1915,#9b2c2c,#c45c26,#6b4c9a';

alter table assignments add column shirt smallint not null default 1;

create table keepers (
  match_id text not null references matches (id),
  team smallint not null,
  shirt smallint not null,
  primary key (match_id, team)
);

update groups
set owner_id = (
  select players.id from players where players.group_id = groups.id order by players.created_at asc limit 1
)
where owner_id is null;
