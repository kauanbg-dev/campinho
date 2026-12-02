import assert from "node:assert/strict";
import test from "node:test";
import { lineupSentence, planTeams, splitSizes } from "./lineup.ts";

test("12 confirmados com 5 na linha fecham 2 times", () => {
  assert.deepEqual(planTeams(12, 5), { teamCount: 2, leftover: 2 });
});

test("10 confirmados com 5 na linha fecham 2 times cheios", () => {
  assert.deepEqual(planTeams(10, 5), { teamCount: 2, leftover: 0 });
});

test("8 confirmados com 5 na linha não fecham dois times", () => {
  assert.deepEqual(planTeams(8, 5), { teamCount: 1, leftover: 3 });
  assert.match(lineupSentence(8, 5, 1), /ainda não fecha/);
});

test("3 times com 8 confirmados e 4 na linha ficam 3, 3 e 2", () => {
  assert.deepEqual(splitSizes(8, 3, 4), [3, 3, 2]);
});

test("5 times com 8 confirmados não fecham", () => {
  assert.deepEqual(splitSizes(8, 5, 4), []);
});
