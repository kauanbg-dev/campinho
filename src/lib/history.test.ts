import assert from "node:assert/strict";
import test from "node:test";
import { collectGoalDays, dayTeams, formatTally, winnerIndexes } from "./history.ts";

test("placar junta o nome com o número de gols", () => {
  assert.equal(formatTally(["Caio", "Lena", "Caio"]), "Caio 2 · Lena");
});

test("agrupa gols pela data", () => {
  const days = collectGoalDays(["2026-12-03", "2026-12-03", "2026-11-26"]);
  assert.equal(days[0]?.playedOn, "2026-12-03");
  assert.equal(days[0]?.count, 2);
  assert.equal(days[1]?.playedOn, "2026-11-26");
});

test("o time com mais gols ganha o dia", () => {
  const teams = dayTeams(
    [
      { color: "#111", players: [{ id: "a", name: "A" }] },
      { color: "#222", players: [{ id: "b", name: "B" }, { id: "c", name: "C" }] },
    ],
    [{ playerId: "a" }, { playerId: "a" }, { playerId: "b" }],
  );
  assert.deepEqual(winnerIndexes(teams), [0]);
  assert.equal(teams[0]?.goals, 2);
  assert.equal(teams[1]?.goals, 1);
});
