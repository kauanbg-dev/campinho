import { formatDayLabel, formatMatchLabel } from "./schedule.ts";
import { mostWins } from "./pitch.ts";
import type { GoalDay, PastMatch, PastTeam, Person } from "./types.ts";

export function tallyNames(names: string[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const name of names) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "pt"));
}

export function formatTally(names: string[]): string {
  const rows = tallyNames(names);
  if (rows.length === 0) return "Ninguém marcou";
  return rows.map((row) => (row.count > 1 ? `${row.name} ${row.count}` : row.name)).join(" · ");
}

export function collectGoalDays(scoredOn: string[]): GoalDay[] {
  const counts = new Map<string, number>();
  for (const playedOn of scoredOn) {
    counts.set(playedOn, (counts.get(playedOn) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((left, right) => right[0].localeCompare(left[0]))
    .map(([playedOn, count]) => ({
      playedOn,
      label: formatDayLabel(playedOn),
      count,
    }));
}

export function addGoalDay(days: GoalDay[], playedOn: string): GoalDay[] {
  const next = days.map((day) =>
    day.playedOn === playedOn ? { ...day, count: day.count + 1 } : day,
  );
  if (next.some((day) => day.playedOn === playedOn)) {
    return next.sort((a, b) => b.playedOn.localeCompare(a.playedOn));
  }
  return [{ playedOn, label: formatDayLabel(playedOn), count: 1 }, ...days].sort((a, b) =>
    b.playedOn.localeCompare(a.playedOn),
  );
}

export function removeGoalDay(days: GoalDay[], playedOn: string): GoalDay[] {
  return days
    .map((day) => (day.playedOn === playedOn ? { ...day, count: day.count - 1 } : day))
    .filter((day) => day.count > 0);
}

export function dayTeams(
  squads: { color: string; players: Person[] }[],
  goals: { playerId: string }[],
): PastTeam[] {
  const scored = new Map<string, number>();
  for (const goal of goals) {
    scored.set(goal.playerId, (scored.get(goal.playerId) ?? 0) + 1);
  }
  return squads.map((squad) => ({
    color: squad.color,
    players: squad.players.map((person) => ({ id: person.id, name: person.name })),
    goals: squad.players.reduce((total, person) => total + (scored.get(person.id) ?? 0), 0),
    wins: 0,
  }));
}

export function winnerIndexes(teams: PastTeam[]): number[] {
  if (teams.length === 0) return [];
  const byWins = mostWins(teams.map((team) => team.wins));
  if (byWins.length > 0) return byWins;
  const best = Math.max(...teams.map((team) => team.goals));
  return teams.flatMap((team, index) => (team.goals === best ? [index] : []));
}

export function snapshotMatch(input: {
  playedOn: string;
  weekday: number;
  scorers: string[];
  squads: { color: string; players: Person[] }[];
  goals: { playerId: string }[];
  wins?: number[];
}): PastMatch {
  const teams = dayTeams(input.squads, input.goals).map((team, index) => ({
    ...team,
    wins: input.wins?.[index] ?? 0,
  }));
  return {
    playedOn: input.playedOn,
    label: formatMatchLabel(input.playedOn, input.weekday),
    scorers: input.scorers,
    teams,
    winners: winnerIndexes(teams),
  };
}
