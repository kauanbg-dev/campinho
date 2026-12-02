import assert from "node:assert/strict";
import test from "node:test";
import { dealTeams } from "./deal.ts";
import { shuffle } from "./shuffle.ts";

test("o embaralhar não deixa a fila na mesma ordem", () => {
  const source = ["a", "b", "c", "d", "e", "f", "g", "h"];
  let moved = 0;
  for (let round = 0; round < 40; round += 1) {
    const next = shuffle(source);
    assert.deepEqual([...next].sort(), source);
    if (next.join("") !== source.join("")) moved += 1;
  }
  assert.ok(moved >= 38);
});

test("quem sobra e o time maior também mudam de lugar", () => {
  const people = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const leftovers = new Set<string>();
  const bigTeams = new Set<number>();
  for (let round = 0; round < 80; round += 1) {
    const spare = dealTeams(people, 2, 3);
    assert.equal(spare.leftover.length, 2);
    spare.leftover.forEach((name) => leftovers.add(name));
    const uneven = dealTeams(people, 3, 4);
    assert.deepEqual([...uneven.teams.map((team) => team.length)].sort((a, b) => a - b), [2, 3, 3]);
    uneven.teams.forEach((team, index) => {
      if (team.length === 3) bigTeams.add(index);
    });
  }
  assert.ok(leftovers.size >= 6);
  assert.ok(bigTeams.size === 3);
});
