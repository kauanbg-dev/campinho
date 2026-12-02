import { dealTeams, sameSizes } from "@/lib/deal";
import { pickOne, pickOther } from "@/lib/shuffle";
import type { Query } from "@/lib/db";
import { sql, tx } from "@/lib/db";
import { PeladaError, isUniqueViolation } from "@/lib/errors";
import {
  WEEKDAY_LABELS,
  formatKickoff,
  formatMatchLabel,
  nextMatchDate,
  nextPlayedOn,
  todayIso,
} from "@/lib/schedule";
import { DEFAULT_COLORS, parseColors, splitSizes } from "@/lib/lineup";
import { hashToken, makeCode, makeToken, newId } from "@/lib/tokens";
import { presentVests } from "@/lib/vests";
import { collectGoalDays, snapshotMatch } from "@/lib/history";
import { countWins, liveScore, partidaWinner, teamPairs } from "@/lib/pitch";
import type { Draw, Goal, GroupView, PastMatch, Person, PitchResult, PitchView, RankingRow, RsvpStatus, Squad } from "@/lib/types";

const ROSTER_LIMIT = 40;
const GOAL_LIMIT = 40;
const GROUP_LIMIT = 5000;

type GroupRow = {
  id: string;
  code: string;
  name: string;
  place: string;
  weekday: number;
  kickoff: string;
  max_players: number;
  line_size: number;
  team_count: number;
  owner_id: string;
  colors: string[];
};

type PlayerRow = { id: string; name: string; token_hash: string };
type MatchRow = { id: string; played_on: string; status: string };
type RsvpRow = { player_id: string; status: string };
type GoalRow = { id: string; player_id: string; player_name: string; match_id: string; played_on: string };

function asNumber(value: unknown): number {
  return Number(value);
}

/** pg/PGlite devolvem Date; String(date) quebra no SQL — precisa de ISO. */
function asIsoTimestamp(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const raw = String(value).trim();
  if (raw === "") return null;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? raw : new Date(ms).toISOString();
}

async function findGroup(query: Query, code: string): Promise<GroupRow | null> {
  const rows = await query(
    "select id, code, name, place, weekday, kickoff, max_players, line_size, team_count, owner_id, colors from groups where code = $1",
    [code],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    place: String(row.place),
    weekday: asNumber(row.weekday),
    kickoff: String(row.kickoff),
    max_players: asNumber(row.max_players),
    line_size: asNumber(row.line_size) || 5,
    team_count: asNumber(row.team_count) || 2,
    owner_id: String(row.owner_id ?? ""),
    colors: parseColors(String(row.colors ?? "")),
  };
}

async function playersOf(query: Query, groupId: string): Promise<PlayerRow[]> {
  const rows = await query(
    "select id, name, token_hash from players where group_id = $1 order by created_at asc",
    [groupId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    token_hash: String(row.token_hash),
  }));
}

async function openMatch(query: Query, group: GroupRow): Promise<MatchRow> {
  const existing = await query(
    "select id, played_on, status from matches where group_id = $1 and status = 'open' order by played_on asc limit 1",
    [group.id],
  );
  if (existing[0]) {
    return {
      id: String(existing[0].id),
      played_on: String(existing[0].played_on),
      status: String(existing[0].status),
    };
  }
  const playedOn = nextPlayedOn(group.weekday, group.kickoff);
  const id = newId();
  try {
    const inserted = await query(
      "insert into matches (id, group_id, played_on, status) values ($1, $2, $3, 'open') returning id, played_on, status",
      [id, group.id, playedOn],
    );
    return {
      id: String(inserted[0].id),
      played_on: String(inserted[0].played_on),
      status: "open",
    };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const again = await query(
      "select id, played_on, status from matches where group_id = $1 and played_on = $2",
      [group.id, playedOn],
    );
    if (!again[0]) throw error;
    return {
      id: String(again[0].id),
      played_on: String(again[0].played_on),
      status: String(again[0].status),
    };
  }
}

function byName(a: Person, b: Person): number {
  return a.name.localeCompare(b.name, "pt");
}

async function presentGroup(query: Query, group: GroupRow, token: string | null): Promise<GroupView> {
  const players = await playersOf(query, group.id);
  const match = await openMatch(query, group);
  const youHash = token ? hashToken(token) : null;
  const you = players.find((player) => player.token_hash === youHash) ?? null;

  const [
    rsvpRows,
    goalRows,
    presenceRows,
    goalDateRows,
    closedRows,
    historyGoalRows,
    assignmentHistory,
    closedWinRows,
    pastRows,
    assignmentRows,
    keeperRows,
    vestRows,
    pitchBundle,
  ] = await Promise.all([
    query("select player_id, status from rsvps where match_id = $1", [match.id]),
    query(
      `select g.id, g.player_id, p.name as player_name, g.created_at
       from goals g
       join players p on p.id = g.player_id
       where g.match_id = $1
       order by g.created_at asc`,
      [match.id],
    ),
    query(
      `select r.player_id, count(*) as n
       from rsvps r
       join matches m on m.id = r.match_id
       where m.group_id = $1 and r.status = 'in'
       group by r.player_id`,
      [group.id],
    ),
    query(
      `select g.player_id, m.played_on
       from goals g
       join matches m on m.id = g.match_id
       where m.group_id = $1
       order by m.played_on desc, g.created_at desc`,
      [group.id],
    ),
    query(
      `select id, played_on from matches where group_id = $1 and status = 'closed' order by played_on desc`,
      [group.id],
    ),
    query(
      `select m.id as match_id, m.played_on, g.player_id, p.name as player_name
       from matches m
       left join goals g on g.match_id = m.id
       left join players p on p.id = g.player_id
       where m.group_id = $1 and m.status = 'closed'
       order by m.played_on desc, g.created_at asc`,
      [group.id],
    ),
    query(
      `select a.match_id, a.team, a.player_id, p.name
       from assignments a
       join matches m on m.id = a.match_id
       join players p on p.id = a.player_id
       where m.group_id = $1 and m.status = 'closed'
       order by a.team asc, a.shirt asc`,
      [group.id],
    ),
    query(
      `select p.match_id, p.winner
       from partidas p
       join matches m on m.id = p.match_id
       where m.group_id = $1 and m.status = 'closed'`,
      [group.id],
    ).catch(() => [] as Record<string, unknown>[]),
    you
      ? query(
          `select count(*) as n
           from rsvps r
           join matches m on m.id = r.match_id
           where r.player_id = $1 and r.status = 'in' and m.status = 'closed'`,
          [you.id],
        )
      : Promise.resolve([] as Record<string, unknown>[]),
    query(
      "select player_id, team, shirt from assignments where match_id = $1 order by team asc, shirt asc",
      [match.id],
    ),
    query("select team, shirt from keepers where match_id = $1", [match.id]),
    query(
      `select p.id, p.name
       from vest_washes v
       join players p on p.id = v.player_id
       where v.group_id = $1
       order by v.created_at asc`,
      [group.id],
    ),
    Promise.all([
      query("select playing_home, playing_away, pitch_started_at from matches where id = $1", [match.id]).catch(
        () => [] as Record<string, unknown>[],
      ),
      query(
        `select home_team, away_team, home_goals, away_goals, winner
         from partidas where match_id = $1 order by created_at asc`,
        [match.id],
      ).catch(() => [] as Record<string, unknown>[]),
    ]),
  ]);

  const rsvps = new Map(
    rsvpRows.map((row) => [String((row as RsvpRow).player_id), String((row as RsvpRow).status)]),
  );

  const goals: Goal[] = goalRows.map((row) => ({
    id: String(row.id),
    playerId: String(row.player_id),
    playerName: String(row.player_name),
  }));

  const inside: Person[] = [];
  const out: Person[] = [];
  const waiting: Person[] = [];
  for (const player of players) {
    const person = { id: player.id, name: player.name };
    const status = rsvps.get(player.id);
    if (status === "in") inside.push(person);
    else if (status === "out") out.push(person);
    else waiting.push(person);
  }
  inside.sort(byName);
  out.sort(byName);
  waiting.sort(byName);

  const presences = new Map(presenceRows.map((row) => [String(row.player_id), asNumber(row.n)]));
  const scoredOn = new Map<string, string[]>();
  const goalCounts = new Map<string, number>();
  for (const row of goalDateRows) {
    const playerId = String(row.player_id);
    const list = scoredOn.get(playerId) ?? [];
    list.push(String(row.played_on));
    scoredOn.set(playerId, list);
    goalCounts.set(playerId, (goalCounts.get(playerId) ?? 0) + 1);
  }
  const ranking: RankingRow[] = players
    .map((player) => ({
      id: player.id,
      name: player.name,
      goals: goalCounts.get(player.id) ?? 0,
      presences: presences.get(player.id) ?? 0,
      goalDays: collectGoalDays(scoredOn.get(player.id) ?? []),
    }))
    .sort((a, b) => b.goals - a.goals || b.presences - a.presences || a.name.localeCompare(b.name, "pt"));

  const scorersByMatch = new Map<string, string[]>();
  const goalsByMatch = new Map<string, { playerId: string }[]>();
  for (const row of historyGoalRows) {
    const matchId = String(row.match_id);
    if (row.player_name) {
      const scorers = scorersByMatch.get(matchId) ?? [];
      scorers.push(String(row.player_name));
      scorersByMatch.set(matchId, scorers);
    }
    if (row.player_id) {
      const goals = goalsByMatch.get(matchId) ?? [];
      goals.push({ playerId: String(row.player_id) });
      goalsByMatch.set(matchId, goals);
    }
  }
  const squadsByMatch = new Map<string, Map<number, { color: string; players: Person[] }>>();
  for (const row of assignmentHistory) {
    const matchId = String(row.match_id);
    const slot = asNumber(row.team);
    const byTeam = squadsByMatch.get(matchId) ?? new Map();
    const squad = byTeam.get(slot) ?? {
      color: group.colors[slot - 1] ?? DEFAULT_COLORS[slot - 1] ?? DEFAULT_COLORS[0],
      players: [] as Person[],
    };
    squad.players.push({ id: String(row.player_id), name: String(row.name) });
    byTeam.set(slot, squad);
    squadsByMatch.set(matchId, byTeam);
  }
  const winsByMatch = new Map<string, number[]>();
  for (const row of closedWinRows) {
    const matchId = String(row.match_id);
    const winner = row.winner == null ? null : asNumber(row.winner);
    if (winner === null || winner < 1) continue;
    const wins = winsByMatch.get(matchId) ?? [];
    wins[winner - 1] = (wins[winner - 1] ?? 0) + 1;
    winsByMatch.set(matchId, wins);
  }
  const history: PastMatch[] = closedRows.slice(0, 8).map((row) => {
    const matchId = String(row.id);
    const squads = [...(squadsByMatch.get(matchId)?.entries() ?? [])]
      .sort((left, right) => left[0] - right[0])
      .map(([, squad]) => squad);
    const rawWins = winsByMatch.get(matchId) ?? [];
    const wins = squads.map((_, index) => rawWins[index] ?? 0);
    return snapshotMatch({
      playedOn: String(row.played_on),
      weekday: group.weekday,
      scorers: scorersByMatch.get(matchId) ?? [],
      squads,
      goals: goalsByMatch.get(matchId) ?? [],
      wins,
    });
  });

  const liberada = asNumber(pastRows[0]?.n) > 0;

  const keeperByTeam = new Map(keeperRows.map((row) => [asNumber(row.team), asNumber(row.shirt)]));
  const personById = new Map(inside.map((person) => [person.id, person]));
  const squads = new Map<number, Squad>();
  for (const row of assignmentRows) {
    const person = personById.get(String(row.player_id));
    if (!person) continue;
    const slot = asNumber(row.team);
    const squad = squads.get(slot) ?? {
      color: group.colors[slot - 1] ?? DEFAULT_COLORS[slot - 1] ?? DEFAULT_COLORS[0],
      players: [],
      keeperShirt: keeperByTeam.get(slot) ?? null,
    };
    squad.players.push({ ...person, shirt: asNumber(row.shirt) });
    squads.set(slot, squad);
  }
  const teams = [...squads.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, squad]) => ({
      ...squad,
      keeperShirt: squad.players.some((player) => player.shirt === squad.keeperShirt) ? squad.keeperShirt : null,
    }));
  const assignedIds = new Set(teams.flatMap((squad) => squad.players.map((player) => player.id)));
  const leftover = inside.filter((person) => !assignedIds.has(person.id));
  const sizes = splitSizes(inside.length, group.team_count, group.line_size);
  const draw: Draw | null =
    teams.length === 0
      ? null
      : {
          lineSize: group.line_size,
          teamCount: teams.length,
          leftover,
          teams,
          outdated:
            sizes.length !== teams.length ||
            !sameSizes(
              teams.map((squad) => squad.players.length),
              sizes,
            ),
        };

  const washed: Person[] = vestRows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
  }));
  const vests = presentVests(inside, washed);

  const [pitchMeta, partidaRows] = pitchBundle;
  const results: PitchResult[] = partidaRows.map((row) => ({
    home: asNumber(row.home_team) - 1,
    away: asNumber(row.away_team) - 1,
    homeGoals: asNumber(row.home_goals),
    awayGoals: asNumber(row.away_goals),
    winner: row.winner == null ? null : asNumber(row.winner) - 1,
  }));
  const startedAt = pitchMeta[0]?.pitch_started_at ? String(pitchMeta[0].pitch_started_at) : "";
  const startedMs = startedAt === "" ? null : Date.parse(startedAt);
  const liveGoalRows =
    startedMs === null || Number.isNaN(startedMs)
      ? []
      : goalRows.filter((row) => Date.parse(String(row.created_at)) >= startedMs);
  const beforeCount =
    startedMs === null || Number.isNaN(startedMs)
      ? goals.length
      : goalRows.filter((row) => Date.parse(String(row.created_at)) < startedMs).length;
  let homeIndex = asNumber(pitchMeta[0]?.playing_home) - 1;
  let awayIndex = asNumber(pitchMeta[0]?.playing_away) - 1;
  if (!Number.isInteger(homeIndex) || homeIndex < 0 || !Number.isInteger(awayIndex) || awayIndex < 0) {
    homeIndex = 0;
    awayIndex = 1;
  }
  const pitch: PitchView | null =
    !draw || draw.outdated || draw.teams.length < 2
      ? null
      : (() => {
          const pairs = teamPairs(draw.teams.length);
          const safeHome = homeIndex < draw.teams.length ? homeIndex : 0;
          const safeAway = awayIndex < draw.teams.length && awayIndex !== safeHome ? awayIndex : Math.min(1, draw.teams.length - 1);
          const homeIds = new Set(draw.teams[safeHome]?.players.map((person) => person.id) ?? []);
          const awayIds = new Set(draw.teams[safeAway]?.players.map((person) => person.id) ?? []);
          const live = liveScore(
            liveGoalRows.map((row) => ({ playerId: String(row.player_id) })),
            homeIds,
            awayIds,
          );
          return {
            home: safeHome,
            away: safeAway,
            pairs,
            liveHome: live.home,
            liveAway: live.away,
            results,
            wins: countWins(draw.teams.length, results),
            startedAtGoalCount: beforeCount,
          };
        })();

  return {
    code: group.code,
    name: group.name,
    place: group.place,
    weekday: group.weekday,
    weekdayLabel: WEEKDAY_LABELS[group.weekday] ?? "Dia",
    kickoff: group.kickoff,
    kickoffLabel: formatKickoff(group.kickoff),
    maxPlayers: group.max_players,
    you: you ? { id: you.id, name: you.name } : null,
    youAreOwner: you ? you.id === (group.owner_id || players[0]?.id) : false,
    liberada,
    lineSize: group.line_size,
    teamCount: group.team_count,
    colors: group.colors,
    match: {
      id: match.id,
      playedOn: match.played_on,
      label: formatMatchLabel(match.played_on, group.weekday),
      inside,
      out,
      waiting,
      goals,
    },
    draw,
    pitch,
    vests,
    ranking,
    history,
  };
}

async function requireMember(query: Query, groupId: string, token: string): Promise<PlayerRow> {
  const players = await playersOf(query, groupId);
  const hash = hashToken(token);
  const player = players.find((item) => item.token_hash === hash);
  if (!player) {
    throw new PeladaError(401, "Entra no campinho com o seu nome para fazer isso.");
  }
  return player;
}

export async function loadGroup(code: string, token: string | null): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    return presentGroup(query, group, token);
  });
}

export async function createGroup(input: {
  name: string;
  place: string;
  weekday: number;
  kickoff: string;
  maxPlayers: number;
  playerName: string;
}): Promise<{ token: string; group: GroupView }> {
  const count = await sql<{ n: number }>("select count(*) as n from groups");
  if (asNumber(count[0]?.n) >= GROUP_LIMIT) {
    throw new PeladaError(400, "Já tem campinho demais por aqui. Tenta de novo mais tarde.");
  }

  const token = makeToken();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeCode();
    try {
      const group = await tx(async (query) => {
        const groupId = newId();
        const playerId = newId();
        const matchId = newId();
        const playedOn = nextPlayedOn(input.weekday, input.kickoff);
        await query(
          "insert into groups (id, code, name, place, weekday, kickoff, max_players) values ($1, $2, $3, $4, $5, $6, $7)",
          [groupId, code, input.name, input.place, input.weekday, input.kickoff, input.maxPlayers],
        );
        await query(
          "insert into players (id, group_id, name, token_hash) values ($1, $2, $3, $4)",
          [playerId, groupId, input.playerName, hashToken(token)],
        );
        await query(
          "insert into matches (id, group_id, played_on, status) values ($1, $2, $3, 'open')",
          [matchId, groupId, playedOn],
        );
        await query(
          "insert into rsvps (match_id, player_id, status) values ($1, $2, 'in')",
          [matchId, playerId],
        );
        await query("update groups set owner_id = $1 where id = $2", [playerId, groupId]);
        const created = await findGroup(query, code);
        if (!created) throw new PeladaError(500, "Não deu para criar o campinho.");
        return presentGroup(query, created, token);
      });
      return { token, group };
    } catch (error) {
      if (isUniqueViolation(error) && attempt < 4) continue;
      if (isUniqueViolation(error)) {
        throw new PeladaError(409, "Já tem alguém com esse nome nesse campinho.");
      }
      throw error;
    }
  }
  throw new PeladaError(500, "Não deu para criar o campinho.");
}

export async function joinGroup(code: string, playerName: string): Promise<{ token: string; group: GroupView }> {
  const token = makeToken();
  try {
    const group = await tx(async (query) => {
      const found = await findGroup(query, code);
      if (!found) throw new PeladaError(404, "Não achei campinho com esse código.");
      const players = await playersOf(query, found.id);
      if (players.length >= ROSTER_LIMIT) {
        throw new PeladaError(400, "Esse campinho já tem gente demais.");
      }
      await query(
        "insert into players (id, group_id, name, token_hash) values ($1, $2, $3, $4)",
        [newId(), found.id, playerName, hashToken(token)],
      );
      return presentGroup(query, found, token);
    });
    return { token, group };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new PeladaError(409, "Esse nome já está no campinho. Se for você, abre no mesmo celular.");
    }
    throw error;
  }
}

export async function addNames(code: string, token: string, names: string[]): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    let players = await playersOf(query, group.id);
    const insideRows = await query(
      "select count(*) as n from rsvps where match_id = $1 and status = 'in'",
      [match.id],
    );
    let insideCount = asNumber(insideRows[0]?.n);
    for (const name of names) {
      if (insideCount >= group.max_players) {
        throw new PeladaError(409, "A lista está cheia. Tira alguém ou abre mais vaga.");
      }
      if (players.length >= ROSTER_LIMIT) {
        throw new PeladaError(400, "Esse campinho já tem gente demais.");
      }
      let player = players.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!player) {
        const playerId = newId();
        await query(
          "insert into players (id, group_id, name, token_hash) values ($1, $2, $3, $4)",
          [playerId, group.id, name, hashToken(makeToken())],
        );
        player = { id: playerId, name, token_hash: "" };
        players = [...players, player];
      }
      const already = await query(
        "select status from rsvps where match_id = $1 and player_id = $2",
        [match.id, player.id],
      );
      const wasIn = already[0] && String(already[0].status) === "in";
      await query(
        `insert into rsvps (match_id, player_id, status) values ($1, $2, 'in')
         on conflict (match_id, player_id) do update set status = 'in', updated_at = now()`,
        [match.id, player.id],
      );
      if (!wasIn) insideCount += 1;
    }
    return presentGroup(query, group, token);
  });
}

export async function renamePlayer(code: string, token: string, playerId: string, playerName: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const players = await playersOf(query, group.id);
    const target = players.find((player) => player.id === playerId);
    if (!target) throw new PeladaError(404, "Não achei esse nome no campinho.");
    const taken = players.some(
      (player) => player.id !== playerId && player.name.toLowerCase() === playerName.toLowerCase(),
    );
    if (taken) throw new PeladaError(409, "Esse nome já está no campinho.");
    try {
      await query("update players set name = $1 where id = $2 and group_id = $3", [
        playerName,
        playerId,
        group.id,
      ]);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new PeladaError(409, "Esse nome já está no campinho.");
      }
      throw error;
    }
    return presentGroup(query, group, token);
  });
}

export async function removePlayer(code: string, token: string, playerId: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const players = await playersOf(query, group.id);
    if (!players.some((player) => player.id === playerId)) {
      throw new PeladaError(404, "Não achei esse nome no campinho.");
    }
    if (players.length <= 1) {
      throw new PeladaError(400, "Fica pelo menos um nome no campinho.");
    }
    await query("delete from vest_washes where player_id = $1", [playerId]);
    await query("delete from assignments where player_id = $1", [playerId]);
    await query("delete from rsvps where player_id = $1", [playerId]);
    await query("delete from goals where player_id = $1", [playerId]);
    await query("delete from players where id = $1 and group_id = $2", [playerId, group.id]);
    if (group.owner_id === playerId) {
      const nextOwner = await query(
        "select id from players where group_id = $1 order by created_at asc limit 1",
        [group.id],
      );
      await query("update groups set owner_id = $1 where id = $2", [String(nextOwner[0]?.id ?? ""), group.id]);
    }
    return presentGroup(query, group, token);
  });
}

export async function setRsvp(code: string, token: string, status: RsvpStatus): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    const player = await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    if (status === "in") {
      const rows = await query(
        "select count(*) as n from rsvps where match_id = $1 and status = 'in' and player_id <> $2",
        [match.id, player.id],
      );
      if (asNumber(rows[0]?.n) >= group.max_players) {
        throw new PeladaError(409, "A lista está cheia. Espera alguém desistir.");
      }
    }
    await query(
      `insert into rsvps (match_id, player_id, status) values ($1, $2, $3)
       on conflict (match_id, player_id) do update set status = excluded.status, updated_at = now()`,
      [match.id, player.id, status],
    );
    return presentGroup(query, group, token);
  });
}

export async function addGoal(code: string, token: string, playerId: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    const inside = await query(
      "select player_id from rsvps where match_id = $1 and player_id = $2 and status = 'in'",
      [match.id, playerId],
    );
    if (!inside[0]) {
      throw new PeladaError(400, "Só anota gol de quem confirmou presença.");
    }
    const total = await query("select count(*) as n from goals where match_id = $1", [match.id]);
    if (asNumber(total[0]?.n) >= GOAL_LIMIT) {
      throw new PeladaError(400, "Já anotamos gols demais neste jogo.");
    }
    await query("insert into goals (id, match_id, player_id) values ($1, $2, $3)", [
      newId(),
      match.id,
      playerId,
    ]);
    return presentGroup(query, group, token);
  });
}

export async function removeGoal(code: string, token: string, goalId: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    await query("delete from goals where id = $1 and match_id = $2", [goalId, match.id]);
    return presentGroup(query, group, token);
  });
}

export async function closeMatch(code: string, token: string, wins: number[] = []): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    const teamRows = await query(
      "select distinct team from assignments where match_id = $1 order by team asc",
      [match.id],
    );
    const teamCount = teamRows.length;
    if (teamCount >= 2) {
      const dayWins =
        wins.length === teamCount ? wins : Array.from({ length: teamCount }, () => 0);
      await query("delete from partidas where match_id = $1", [match.id]);
      for (let team = 0; team < dayWins.length; team += 1) {
        const count = Math.max(0, Math.min(30, Math.floor(dayWins[team] ?? 0)));
        const opponent = team === 0 ? 2 : 1;
        for (let index = 0; index < count; index += 1) {
          await query(
            `insert into partidas (id, match_id, home_team, away_team, home_goals, away_goals, winner)
             values ($1, $2, $3, $4, 1, 0, $5)`,
            [newId(), match.id, team + 1, opponent, team + 1],
          );
        }
      }
    }
    const closed = await query(
      "update matches set status = 'closed' where id = $1 and status = 'open' returning id",
      [match.id],
    );
    if (!closed[0]) throw new PeladaError(409, "Esse campinho já foi encerrado.");
    const nextDate = nextMatchDate(group.weekday, match.played_on, todayIso());
    try {
      await query(
        "insert into matches (id, group_id, played_on, status) values ($1, $2, $3, 'open')",
        [newId(), group.id, nextDate],
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
    return presentGroup(query, group, token);
  });
}

export async function setMaxPlayers(code: string, token: string, maxPlayers: number): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    await query("update groups set max_players = $1 where id = $2", [maxPlayers, group.id]);
    return presentGroup(query, { ...group, max_players: maxPlayers }, token);
  });
}

export async function setTeamCount(code: string, token: string, teamCount: number): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    await query("update groups set team_count = $1 where id = $2", [teamCount, group.id]);
    return presentGroup(query, { ...group, team_count: teamCount }, token);
  });
}

export async function setLineSize(code: string, token: string, lineSize: number): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    await query("update groups set line_size = $1 where id = $2", [lineSize, group.id]);
    return presentGroup(query, { ...group, line_size: lineSize }, token);
  });
}

export async function setColors(code: string, token: string, colors: string[]): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const next = [...DEFAULT_COLORS];
    colors.forEach((color, index) => {
      if (index < next.length) next[index] = color;
    });
    await query("update groups set colors = $1 where id = $2", [next.join(","), group.id]);
    return presentGroup(query, { ...group, colors: next }, token);
  });
}

export async function drawKeeper(code: string, token: string, teamSlot: number): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    const team = teamSlot + 1;
    const shirts = await query(
      "select shirt from assignments where match_id = $1 and team = $2",
      [match.id, team],
    );
    if (shirts.length === 0) {
      throw new PeladaError(400, "Sorteia os times antes de tirar quem agarra.");
    }
    const numbers = shirts.map((row) => asNumber(row.shirt));
    const current = asNumber(
      (await query("select shirt from keepers where match_id = $1 and team = $2", [match.id, team]))[0]?.shirt,
    );
    const shirt = pickOther(numbers, Number.isFinite(current) && current > 0 ? current : null);
    await query(
      `insert into keepers (match_id, team, shirt) values ($1, $2, $3)
       on conflict (match_id, team) do update set shirt = excluded.shirt`,
      [match.id, team, shirt],
    );
    return presentGroup(query, group, token);
  });
}

export async function drawTeams(code: string, token: string, lineSize: number): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const match = await openMatch(query, group);
    const inside = await query(
      `select p.id
       from rsvps r
       join players p on p.id = r.player_id
       where r.match_id = $1 and r.status = 'in'`,
      [match.id],
    );
    const sizes = splitSizes(inside.length, group.team_count, lineSize);
    if (sizes.length < 2) {
      throw new PeladaError(
        400,
        `${inside.length} confirmados, ${lineSize} na linha, ${group.team_count} times. Ainda não fecha.`,
      );
    }
    await query("update groups set line_size = $1 where id = $2", [lineSize, group.id]);
    const dealt = dealTeams(
      inside.map((row) => String(row.id)),
      group.team_count,
      lineSize,
    );
    await query("delete from keepers where match_id = $1", [match.id]);
    await query("delete from assignments where match_id = $1", [match.id]);
    await query("delete from partidas where match_id = $1", [match.id]);
    for (let team = 0; team < dealt.teams.length; team += 1) {
      const squad = dealt.teams[team] ?? [];
      for (let index = 0; index < squad.length; index += 1) {
        await query(
          "insert into assignments (match_id, player_id, team, shirt) values ($1, $2, $3, $4)",
          [match.id, squad[index], team + 1, index + 1],
        );
      }
    }
    await query(
      "update matches set playing_home = 1, playing_away = 2, pitch_started_at = now() where id = $1",
      [match.id],
    );
    return presentGroup(query, { ...group, line_size: lineSize }, token);
  });
}

async function liveGoalsForPair(
  query: Query,
  matchId: string,
  startedAt: string | null,
  homeIds: Set<string>,
  awayIds: Set<string>,
): Promise<{ home: number; away: number }> {
  const since = asIsoTimestamp(startedAt);
  if (!since) return { home: 0, away: 0 };
  const rows = await query(
    "select player_id from goals where match_id = $1 and created_at >= $2::timestamptz",
    [matchId, since],
  );
  return liveScore(
    rows.map((row) => ({ playerId: String(row.player_id) })),
    homeIds,
    awayIds,
  );
}

export async function setPitch(code: string, token: string, home: number, away: number): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const view = await presentGroup(query, group, token);
    if (!view.draw || view.draw.outdated || view.draw.teams.length < 2) {
      throw new PeladaError(400, "Sorteia os times antes de botar alguém em campo.");
    }
    if (
      home === away ||
      home < 0 ||
      away < 0 ||
      home >= view.draw.teams.length ||
      away >= view.draw.teams.length
    ) {
      throw new PeladaError(400, "Escolhe dois times diferentes.");
    }
    const match = await openMatch(query, group);
    const started = await query("select pitch_started_at from matches where id = $1", [match.id]);
    const startedAt = asIsoTimestamp(started[0]?.pitch_started_at);
    if (
      view.pitch &&
      (view.pitch.home !== home || view.pitch.away !== away) &&
      (view.pitch.liveHome > 0 || view.pitch.liveAway > 0)
    ) {
      const homeIds = new Set(view.draw.teams[view.pitch.home]?.players.map((person) => person.id) ?? []);
      const awayIds = new Set(view.draw.teams[view.pitch.away]?.players.map((person) => person.id) ?? []);
      const score = await liveGoalsForPair(query, match.id, startedAt, homeIds, awayIds);
      const winner = partidaWinner(view.pitch.home, view.pitch.away, score.home, score.away);
      await query(
        `insert into partidas (id, match_id, home_team, away_team, home_goals, away_goals, winner)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [
          newId(),
          match.id,
          view.pitch.home + 1,
          view.pitch.away + 1,
          score.home,
          score.away,
          winner === null ? null : winner + 1,
        ],
      );
    }
    await query(
      "update matches set playing_home = $1, playing_away = $2, pitch_started_at = now() where id = $3",
      [home + 1, away + 1, match.id],
    );
    return presentGroup(query, group, token);
  });
}

export async function endPartida(code: string, token: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const view = await presentGroup(query, group, token);
    if (!view.pitch || !view.draw) {
      throw new PeladaError(400, "Sorteia os times e põe dois em campo para encerrar a partida.");
    }
    const match = await openMatch(query, group);
    const started = await query("select pitch_started_at from matches where id = $1", [match.id]);
    const startedAt = asIsoTimestamp(started[0]?.pitch_started_at);
    const homeIds = new Set(view.draw.teams[view.pitch.home]?.players.map((person) => person.id) ?? []);
    const awayIds = new Set(view.draw.teams[view.pitch.away]?.players.map((person) => person.id) ?? []);
    const score = await liveGoalsForPair(query, match.id, startedAt, homeIds, awayIds);
    const winner = partidaWinner(view.pitch.home, view.pitch.away, score.home, score.away);
    await query(
      `insert into partidas (id, match_id, home_team, away_team, home_goals, away_goals, winner)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        newId(),
        match.id,
        view.pitch.home + 1,
        view.pitch.away + 1,
        score.home,
        score.away,
        winner === null ? null : winner + 1,
      ],
    );
    await query("update matches set pitch_started_at = now() where id = $1", [match.id]);
    return presentGroup(query, group, token);
  });
}

export async function drawVest(code: string, token: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    const view = await presentGroup(query, group, token);
    if (view.match.inside.length === 0) {
      throw new PeladaError(400, "Confirma quem vai antes de sortear os coletes.");
    }
    if (view.vests.eligible.length === 0) {
      throw new PeladaError(400, "Todo mundo que veio hoje já lavou. Começa a rodada de novo.");
    }
    const picked = pickOne(view.vests.eligible);
    try {
      await query("insert into vest_washes (group_id, player_id) values ($1, $2)", [group.id, picked.id]);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new PeladaError(409, "Esse nome já lavou nesta rodada.");
      }
      throw error;
    }
    return presentGroup(query, group, token);
  });
}

export async function resetVests(code: string, token: string): Promise<GroupView> {
  return tx(async (query) => {
    const group = await findGroup(query, code);
    if (!group) throw new PeladaError(404, "Não achei campinho com esse código.");
    await requireMember(query, group.id, token);
    await query("delete from vest_washes where group_id = $1", [group.id]);
    return presentGroup(query, group, token);
  });
}
