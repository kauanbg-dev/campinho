import { dealTeams, sameSizes } from "./deal.ts";
import { DEFAULT_COLORS, splitSizes } from "./lineup.ts";
import { pickOne, pickOther } from "./shuffle.ts";

function splitNames(raw: string): string[] {
  return raw
    .split(/[\n,;]+|\se\s/gi)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part) => part.length >= 2);
}
import { formatMatchLabel, nextMatchDate } from "./schedule.ts";
import { addGoalDay, collectGoalDays, removeGoalDay, snapshotMatch } from "./history.ts";
import { countWins, liveScore, partidaWinner, teamPairs } from "./pitch.ts";
import { presentVests } from "./vests.ts";
import type { Draw, GroupView, Person, PitchView, RsvpStatus } from "./types.ts";

export type Step = { group: GroupView; error?: string };

function sorted(people: Person[]): Person[] {
  return [...people].sort((a, b) => a.name.localeCompare(b.name, "pt"));
}

function roster(group: GroupView): Person[] {
  return [...group.match.inside, ...group.match.out, ...group.match.waiting];
}

function withPitch(group: GroupView): GroupView {
  if (!group.draw || group.draw.outdated || group.draw.teams.length < 2) {
    return { ...group, pitch: null };
  }
  const home = group.pitch?.home ?? 0;
  const away = group.pitch?.away ?? 1;
  const start = group.pitch?.startedAtGoalCount ?? group.match.goals.length;
  const homeIds = new Set(group.draw.teams[home]?.players.map((person) => person.id) ?? []);
  const awayIds = new Set(group.draw.teams[away]?.players.map((person) => person.id) ?? []);
  const live = liveScore(group.match.goals.slice(start), homeIds, awayIds);
  const results = group.pitch?.results ?? [];
  const pitch: PitchView = {
    home,
    away,
    pairs: teamPairs(group.draw.teams.length),
    liveHome: live.home,
    liveAway: live.away,
    results,
    wins: countWins(group.draw.teams.length, results),
    startedAtGoalCount: start,
  };
  return { ...group, pitch };
}

function withVests(group: GroupView): GroupView {
  const ids = new Set(roster(group).map((person) => person.id));
  const washed = group.vests.washed.filter((person) => ids.has(person.id));
  return { ...group, vests: presentVests(group.match.inside, washed) };
}

function withPresence(group: GroupView, playerId: string, delta: number): GroupView["ranking"] {
  return group.ranking
    .map((row) => (row.id === playerId ? { ...row, presences: row.presences + delta } : row))
    .sort((a, b) => b.goals - a.goals || b.presences - a.presences || a.name.localeCompare(b.name, "pt"));
}

function withGoal(group: GroupView, playerId: string, delta: number): GroupView["ranking"] {
  return group.ranking
    .map((row) => {
      if (row.id !== playerId) return row;
      const goalDays =
        delta > 0
          ? addGoalDay(row.goalDays, group.match.playedOn)
          : removeGoalDay(row.goalDays, group.match.playedOn);
      return { ...row, goals: Math.max(0, row.goals + delta), goalDays };
    })
    .sort((a, b) => b.goals - a.goals || b.presences - a.presences || a.name.localeCompare(b.name, "pt"));
}

export function applyRsvp(group: GroupView, status: RsvpStatus): Step {
  if (!group.you) {
    return { group, error: "Entra no campinho com o seu nome para fazer isso." };
  }
  const you = group.you;
  const wasIn = group.match.inside.some((person) => person.id === you.id);
  if (status === "in" && !wasIn && group.match.inside.length >= group.maxPlayers) {
    return { group, error: "A lista está cheia. Espera alguém desistir." };
  }
  const inside = group.match.inside.filter((person) => person.id !== you.id);
  const out = group.match.out.filter((person) => person.id !== you.id);
  const waiting = group.match.waiting.filter((person) => person.id !== you.id);
  if (status === "in") inside.push(you);
  else out.push(you);
  const nextInside = sorted(inside);
  const delta = status === "in" ? (wasIn ? 0 : 1) : wasIn ? -1 : 0;
  return {
    group: withPitch(withVests({
      ...group,
      ranking: withPresence(group, you.id, delta),
      draw: syncDraw(group.draw, nextInside, group.lineSize, group.teamCount),
      match: {
        ...group.match,
        inside: nextInside,
        out: sorted(out),
        waiting: sorted(waiting),
      },
    })),
  };
}

function syncDraw(draw: GroupView["draw"], inside: Person[], lineSize: number, teamCount: number): GroupView["draw"] {
  if (!draw) return null;
  const ids = new Set(inside.map((person) => person.id));
  const teams = draw.teams
    .map((team) => {
      const players = team.players.filter((person) => ids.has(person.id));
      const keeperShirt = players.some((person) => person.shirt === team.keeperShirt) ? team.keeperShirt : null;
      return { ...team, players, keeperShirt };
    })
    .filter((team) => team.players.length > 0);
  if (teams.length === 0) return null;
  const assigned = new Set(teams.flatMap((team) => team.players.map((person) => person.id)));
  const sizes = splitSizes(inside.length, teamCount, lineSize);
  return {
    lineSize,
    teamCount: teams.length,
    leftover: inside.filter((person) => !assigned.has(person.id)),
    teams,
    outdated:
      sizes.length !== teams.length ||
      !sameSizes(
        teams.map((team) => team.players.length),
        sizes,
      ),
  };
}

export function applyLineSize(group: GroupView, lineSize: number): Step {
  if (!group.you) return { group, error: "Entra na lista para mudar a linha." };
  if (!Number.isInteger(lineSize) || lineSize < 3 || lineSize > 11) {
    return { group, error: "Na linha ficam de 3 a 11." };
  }
  return {
    group: {
      ...group,
      lineSize,
      draw: syncDraw(group.draw, group.match.inside, lineSize, group.teamCount),
    },
  };
}

export function applyAddNames(group: GroupView, raw: string): Step {
  if (!group.you) return { group, error: "Entra na lista para pôr um nome." };
  const names = splitNames(raw);
  if (names.length === 0) return { group, error: "Escreve pelo menos um nome." };
  const people = new Map(roster(group).map((person) => [person.name.toLowerCase(), person]));
  let inside = [...group.match.inside];
  let out = [...group.match.out];
  let waiting = [...group.match.waiting];
  let ranking = group.ranking;
  for (const name of names) {
    if (inside.length >= group.maxPlayers) {
      return { group, error: "A lista está cheia. Tira alguém ou abre mais vaga." };
    }
    const person = people.get(name.toLowerCase()) ?? { id: crypto.randomUUID(), name };
    people.set(name.toLowerCase(), person);
    const wasIn = inside.some((item) => item.id === person.id);
    inside = wasIn ? inside : [...inside, person];
    out = out.filter((item) => item.id !== person.id);
    waiting = waiting.filter((item) => item.id !== person.id);
    if (!ranking.some((row) => row.id === person.id)) {
      ranking = [...ranking, { id: person.id, name: person.name, goals: 0, presences: 1, goalDays: [] }].sort(
        (a, b) => b.goals - a.goals || b.presences - a.presences || a.name.localeCompare(b.name, "pt"),
      );
    } else if (!wasIn) {
      ranking = withPresence({ ...group, ranking }, person.id, 1);
    }
  }
  const nextInside = sorted(inside);
  return {
    group: withVests({
      ...group,
      ranking,
      draw: syncDraw(group.draw, nextInside, group.lineSize, group.teamCount),
      match: { ...group.match, inside: nextInside, out: sorted(out), waiting: sorted(waiting) },
    }),
  };
}

function bumpName(person: Person, playerId: string, name: string): Person {
  return person.id === playerId ? { ...person, name } : person;
}

export function applyRename(group: GroupView, playerId: string, raw: string): Step {
  if (!group.you) return { group, error: "Entra na lista para corrigir um nome." };
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2) return { group, error: "O nome precisa ter pelo menos 2 letras." };
  if (name.length > 24) return { group, error: "O nome passa de 24 letras." };
  const exists = roster(group).some((person) => person.id === playerId);
  if (!exists) return { group, error: "Não achei esse nome no campinho." };
  if (roster(group).some((person) => person.id !== playerId && person.name.toLowerCase() === name.toLowerCase())) {
    return { group, error: "Esse nome já está no campinho." };
  }
  return {
    group: withVests({
      ...group,
      you: group.you.id === playerId ? { ...group.you, name } : group.you,
      ranking: group.ranking
        .map((row) => (row.id === playerId ? { ...row, name } : row))
        .sort((a, b) => b.goals - a.goals || b.presences - a.presences || a.name.localeCompare(b.name, "pt")),
      draw: group.draw
        ? {
            ...group.draw,
            leftover: group.draw.leftover.map((person) => bumpName(person, playerId, name)),
            teams: group.draw.teams.map((team) => ({
              ...team,
              players: team.players.map((person) =>
                person.id === playerId ? { ...person, name } : person,
              ),
            })),
          }
        : null,
      match: {
        ...group.match,
        inside: sorted(group.match.inside.map((person) => bumpName(person, playerId, name))),
        out: sorted(group.match.out.map((person) => bumpName(person, playerId, name))),
        waiting: sorted(group.match.waiting.map((person) => bumpName(person, playerId, name))),
        goals: group.match.goals.map((goal) =>
          goal.playerId === playerId ? { ...goal, playerName: name } : goal,
        ),
      },
    }),
  };
}

export function applyRemovePlayer(group: GroupView, playerId: string): Step {
  if (!group.you) return { group, error: "Entra na lista para tirar um nome." };
  if (roster(group).length <= 1) return { group, error: "Fica pelo menos um nome no campinho." };
  if (!roster(group).some((person) => person.id === playerId)) return { group };
  const drop = (people: Person[]) => people.filter((person) => person.id !== playerId);
  const inside = drop(group.match.inside);
  return {
    group: withVests({
      ...group,
      you: group.you.id === playerId ? null : group.you,
      ranking: group.ranking.filter((row) => row.id !== playerId),
      draw: syncDraw(
        group.draw
          ? {
              ...group.draw,
              leftover: drop(group.draw.leftover),
              teams: group.draw.teams.map((team) => ({
                ...team,
                players: team.players.filter((person) => person.id !== playerId),
              })),
            }
          : null,
        inside,
        group.lineSize,
        group.teamCount,
      ),
      match: {
        ...group.match,
        inside: sorted(inside),
        out: sorted(drop(group.match.out)),
        waiting: sorted(drop(group.match.waiting)),
        goals: group.match.goals.filter((goal) => goal.playerId !== playerId),
      },
    }),
  };
}

export function applyDrawVest(group: GroupView): Step {
  if (!group.you) return { group, error: "Entra na lista para sortear os coletes." };
  if (group.match.inside.length === 0) {
    return { group, error: "Confirma quem vai antes de sortear os coletes." };
  }
  const vests = presentVests(group.match.inside, group.vests.washed);
  if (vests.eligible.length === 0) {
    return { group, error: "Todo mundo que veio hoje já lavou. Começa a rodada de novo." };
  }
  const picked = pickOne(vests.eligible);
  return {
    group: withVests({
      ...group,
      vests: { ...vests, washed: [...vests.washed, picked] },
    }),
  };
}

export function applyResetVests(group: GroupView): Step {
  if (!group.you) return { group, error: "Entra na lista para começar a rodada de novo." };
  return {
    group: withVests({
      ...group,
      vests: { holder: null, washed: [], eligible: group.match.inside },
    }),
  };
}

export function applyMaxPlayers(group: GroupView, maxPlayers: number): Step {
  if (!group.you) return { group, error: "Entra na lista para mexer nas vagas." };
  if (!Number.isInteger(maxPlayers) || maxPlayers < 6 || maxPlayers > 30) {
    return { group, error: "As vagas ficam entre 6 e 30." };
  }
  return { group: { ...group, maxPlayers } };
}

export function applyTeamCount(group: GroupView, teamCount: number): Step {
  if (!group.you) return { group, error: "Entra na lista para mexer nos times." };
  if (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > 6) {
    return { group, error: "Os times ficam entre 2 e 6." };
  }
  return {
    group: {
      ...group,
      teamCount,
      draw: syncDraw(group.draw, group.match.inside, group.lineSize, teamCount),
    },
  };
}

export function applyColors(group: GroupView, colors: string[]): Step {
  if (!group.you) return { group, error: "Entra na lista para escolher as cores." };
  if (colors.length < 2 || colors.some((color) => !/^#[0-9a-fA-F]{6}$/.test(color))) {
    return { group, error: "Escolhe uma cor válida." };
  }
  const next = [...DEFAULT_COLORS];
  colors.forEach((color, index) => {
    if (index < next.length) next[index] = color.toLowerCase();
  });
  const draw: Draw | null = group.draw
    ? {
        ...group.draw,
        teams: group.draw.teams.map((team, index) => ({ ...team, color: next[index] ?? team.color })),
      }
    : null;
  return { group: { ...group, colors: next, draw } };
}

export function applyKeeper(group: GroupView, teamIndex: number): Step {
  if (!group.you) return { group, error: "Entra na lista para sortear quem agarra." };
  const team = group.draw?.teams[teamIndex];
  if (!team || team.players.length === 0) {
    return { group, error: "Sorteia os times antes de tirar quem agarra." };
  }
  const shirt = pickOther(
    team.players.map((person) => person.shirt),
    team.keeperShirt,
  );
  const teams = group.draw!.teams.map((item, index) =>
    index === teamIndex ? { ...item, keeperShirt: shirt } : item,
  );
  return { group: { ...group, draw: { ...group.draw!, teams } } };
}

export function applyDraw(group: GroupView): Step {
  if (!group.you) {
    return { group, error: "Entra na lista para sortear os times." };
  }
  const sizes = splitSizes(group.match.inside.length, group.teamCount, group.lineSize);
  if (sizes.length < 2) {
    return {
      group,
      error: `${group.match.inside.length} confirmados, ${group.lineSize} na linha, ${group.teamCount} times. Ainda não fecha.`,
    };
  }
  const dealt = dealTeams(group.match.inside, group.teamCount, group.lineSize);
  const teams = dealt.teams.map((people, teamIndex) => ({
    color: group.colors[teamIndex] ?? DEFAULT_COLORS[teamIndex] ?? DEFAULT_COLORS[0],
    keeperShirt: null,
    players: people.map((person, index) => ({ ...person, shirt: index + 1 })),
  }));
  return {
    group: withPitch({
      ...group,
      draw: {
        lineSize: group.lineSize,
        teamCount: group.teamCount,
        leftover: dealt.leftover,
        teams,
        outdated: false,
      },
      pitch: {
        home: 0,
        away: 1,
        pairs: teamPairs(teams.length),
        liveHome: 0,
        liveAway: 0,
        results: [],
        wins: Array.from({ length: teams.length }, () => 0),
        startedAtGoalCount: group.match.goals.length,
      },
    }),
  };
}

export function applyPitch(group: GroupView, home: number, away: number): Step {
  if (!group.you) return { group, error: "Entra na lista para mudar quem está em campo." };
  if (!group.draw || group.draw.outdated) {
    return { group, error: "Sorteia os times antes de botar alguém em campo." };
  }
  if (home === away || !group.draw.teams[home] || !group.draw.teams[away]) {
    return { group, error: "Escolhe dois times diferentes." };
  }
  let next = group;
  if (group.pitch && (group.pitch.liveHome > 0 || group.pitch.liveAway > 0) && (group.pitch.home !== home || group.pitch.away !== away)) {
    next = applyEndPartida(group).group;
  }
  return {
    group: withPitch({
      ...next,
      pitch: {
        ...(next.pitch ?? {
          home,
          away,
          pairs: teamPairs(next.draw!.teams.length),
          liveHome: 0,
          liveAway: 0,
          results: [],
          wins: [],
          startedAtGoalCount: next.match.goals.length,
        }),
        home,
        away,
        startedAtGoalCount: next.match.goals.length,
      },
    }),
  };
}

export function applyEndPartida(group: GroupView): Step {
  if (!group.you) return { group, error: "Entra na lista para encerrar a partida." };
  if (!group.pitch || !group.draw) {
    return { group, error: "Sorteia os times e põe dois em campo para encerrar a partida." };
  }
  const result = {
    home: group.pitch.home,
    away: group.pitch.away,
    homeGoals: group.pitch.liveHome,
    awayGoals: group.pitch.liveAway,
    winner: partidaWinner(group.pitch.home, group.pitch.away, group.pitch.liveHome, group.pitch.liveAway),
  };
  return {
    group: withPitch({
      ...group,
      pitch: {
        ...group.pitch,
        results: [...group.pitch.results, result],
        startedAtGoalCount: group.match.goals.length,
      },
    }),
  };
}

export function applyGoal(group: GroupView, playerId: string): Step {
  if (!group.you) {
    return { group, error: "Entra no campinho com o seu nome para anotar um gol." };
  }
  const scorer = group.match.inside.find((person) => person.id === playerId);
  if (!scorer) {
    return { group, error: "Só anota gol de quem confirmou presença." };
  }
  if (group.match.goals.length >= 40) {
    return { group, error: "Já anotamos gols demais neste jogo." };
  }
  return {
    group: withPitch({
      ...group,
      ranking: withGoal(group, playerId, 1),
      match: {
        ...group.match,
        goals: [
          ...group.match.goals,
          { id: crypto.randomUUID(), playerId, playerName: scorer.name },
        ],
      },
    }),
  };
}

export function applyRemoveGoal(group: GroupView, goalId: string): Step {
  if (!group.you) {
    return { group, error: "Entra no campinho com o seu nome para fazer isso." };
  }
  const goal = group.match.goals.find((item) => item.id === goalId);
  if (!goal) return { group };
  return {
    group: withPitch({
      ...group,
      ranking: withGoal(group, goal.playerId, -1),
      match: {
        ...group.match,
        goals: group.match.goals.filter((item) => item.id !== goalId),
      },
    }),
  };
}

export function applyClose(group: GroupView, wins?: number[]): Step {
  if (!group.you) {
    return { group, error: "Entra no campinho com o seu nome para encerrar o jogo." };
  }
  const playedOn = group.match.playedOn;
  const nextDate = nextMatchDate(group.weekday, playedOn, playedOn);
  const teamCount = group.draw?.teams.length ?? 0;
  const dayWins =
    teamCount >= 2
      ? Array.from({ length: teamCount }, (_, index) => {
          const value = wins?.[index] ?? 0;
          return Number.isInteger(value) && value >= 0 ? value : 0;
        })
      : undefined;
  return {
    group: {
      ...group,
      history: [
        snapshotMatch({
          playedOn,
          weekday: group.weekday,
          scorers: group.match.goals.map((goal) => goal.playerName),
          squads: group.draw?.teams ?? [],
          goals: group.match.goals,
          wins: dayWins,
        }),
        ...group.history,
      ].slice(0, 8),
      draw: null,
      pitch: null,
      liberada: true,
      match: {
        ...group.match,
        id: crypto.randomUUID(),
        playedOn: nextDate,
        label: formatMatchLabel(nextDate, group.weekday),
        inside: [],
        out: [],
        waiting: sorted(roster(group)),
        goals: [],
      },
    },
  };
}

export function demoGroup(): GroupView {
  const inside = [
    { id: "caio", name: "Caio" },
    { id: "lena", name: "Lena" },
    { id: "pedro", name: "Pedro" },
    { id: "bia", name: "Bia" },
    { id: "rafa", name: "Rafa" },
    { id: "nina", name: "Nina" },
    { id: "hugo", name: "Hugo" },
    { id: "duda", name: "Duda" },
  ];
  return {
    code: "QUINTA",
    name: "Quinta no campinho",
    place: "Society da rua 4",
    weekday: 4,
    weekdayLabel: "Quinta",
    kickoff: "19:00",
    kickoffLabel: "19h",
    maxPlayers: 12,
    you: { id: "caio", name: "Caio" },
    youAreOwner: true,
    liberada: true,
    lineSize: 4,
    teamCount: 2,
    colors: [...DEFAULT_COLORS],
    vests: presentVests(inside, []),
    pitch: {
      home: 0,
      away: 1,
      pairs: [{ home: 0, away: 1 }],
      liveHome: 3,
      liveAway: 0,
      results: [],
      wins: [0, 0],
      startedAtGoalCount: 0,
    },
    draw: {
      lineSize: 4,
      teamCount: 2,
      leftover: [],
      outdated: false,
      teams: [
        {
          color: DEFAULT_COLORS[0] ?? "#1b5e34",
          keeperShirt: 2,
          players: inside.slice(0, 4).map((person, index) => ({ ...person, shirt: index + 1 })),
        },
        {
          color: DEFAULT_COLORS[1] ?? "#f4f1e8",
          keeperShirt: null,
          players: inside.slice(4).map((person, index) => ({ ...person, shirt: index + 1 })),
        },
      ],
    },
    match: {
      id: "exemplo",
      playedOn: "2026-12-03",
      label: "Quinta, 3 de dez",
      inside,
      out: [{ id: "marcos", name: "Marcos" }],
      waiting: [{ id: "teo", name: "Teo" }],
      goals: [
        { id: "g1", playerId: "caio", playerName: "Caio" },
        { id: "g2", playerId: "lena", playerName: "Lena" },
        { id: "g3", playerId: "caio", playerName: "Caio" },
      ],
    },
    ranking: [
      { id: "caio", name: "Caio", goals: 7, presences: 9, goalDays: collectGoalDays(["2026-12-03", "2026-12-03", "2026-11-26", "2026-11-19", "2026-11-19", "2026-11-12", "2026-11-12"]) },
      { id: "lena", name: "Lena", goals: 5, presences: 8, goalDays: collectGoalDays(["2026-12-03", "2026-11-26", "2026-11-26", "2026-11-12", "2026-11-05"]) },
      { id: "pedro", name: "Pedro", goals: 3, presences: 10, goalDays: collectGoalDays(["2026-11-26", "2026-11-12", "2026-11-05"]) },
      { id: "bia", name: "Bia", goals: 2, presences: 7, goalDays: collectGoalDays(["2026-11-19", "2026-11-05"]) },
      { id: "rafa", name: "Rafa", goals: 2, presences: 6, goalDays: collectGoalDays(["2026-11-12", "2026-11-05"]) },
      { id: "nina", name: "Nina", goals: 1, presences: 8, goalDays: collectGoalDays(["2026-11-19"]) },
      { id: "hugo", name: "Hugo", goals: 1, presences: 5, goalDays: collectGoalDays(["2026-11-12"]) },
      { id: "duda", name: "Duda", goals: 0, presences: 4, goalDays: [] },
      { id: "marcos", name: "Marcos", goals: 0, presences: 3, goalDays: [] },
      { id: "teo", name: "Teo", goals: 0, presences: 2, goalDays: [] },
    ],
    history: [
      snapshotMatch({
        playedOn: "2026-11-26",
        weekday: 4,
        scorers: ["Lena", "Pedro", "Caio"],
        squads: [
          { color: DEFAULT_COLORS[0] ?? "#1b5e34", players: inside.slice(0, 4) },
          { color: DEFAULT_COLORS[1] ?? "#f4f1e8", players: inside.slice(4) },
        ],
        goals: [
          { playerId: "lena" },
          { playerId: "pedro" },
          { playerId: "caio" },
        ],
      }),
      snapshotMatch({
        playedOn: "2026-11-19",
        weekday: 4,
        scorers: ["Caio", "Caio", "Bia"],
        squads: [
          { color: DEFAULT_COLORS[0] ?? "#1b5e34", players: inside.slice(0, 4) },
          { color: DEFAULT_COLORS[1] ?? "#f4f1e8", players: inside.slice(4) },
        ],
        goals: [{ playerId: "caio" }, { playerId: "caio" }, { playerId: "bia" }],
      }),
    ],
  };
}
