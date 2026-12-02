import type { Person, VestView } from "./types.ts";

export function presentVests(inside: Person[], washed: Person[]): VestView {
  const done = new Set(washed.map((person) => person.id));
  return {
    holder: washed.at(-1) ?? null,
    washed,
    eligible: inside.filter((person) => !done.has(person.id)),
  };
}
