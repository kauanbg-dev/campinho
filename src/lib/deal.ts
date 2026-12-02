import { splitSizes } from "./lineup.ts";
import { shuffle } from "./shuffle.ts";

export function dealTeams<T>(people: readonly T[], teamCount: number, lineSize: number): {
  teams: T[][];
  leftover: T[];
} {
  const sizes = splitSizes(people.length, teamCount, lineSize);
  if (sizes.length === 0) return { teams: [], leftover: [...people] };
  const order = shuffle(people);
  const need = sizes.reduce((sum, size) => sum + size, 0);
  const playing = order.slice(0, need);
  const leftover = order.slice(need);
  const seats = shuffle(sizes);
  const teams: T[][] = seats.map(() => []);
  let cursor = 0;
  for (let team = 0; team < seats.length; team += 1) {
    const size = seats[team] ?? 0;
    teams[team] = shuffle(playing.slice(cursor, cursor + size));
    cursor += size;
  }
  return { teams, leftover };
}

export function sameSizes(left: number[], right: number[]): boolean {
  if (left.length !== right.length) return false;
  const a = [...left].sort((x, y) => x - y);
  const b = [...right].sort((x, y) => x - y);
  return a.every((value, index) => value === b[index]);
}
