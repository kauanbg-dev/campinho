import assert from "node:assert/strict";
import test from "node:test";
import {
  countWins,
  liveScore,
  mostWins,
  partidaWinner,
  teamColorName,
  teamPairs,
  versusLabel,
} from "./pitch.ts";

test("monta os confrontos de três times", () => {
  assert.deepEqual(teamPairs(3), [
    { home: 0, away: 1 },
    { home: 0, away: 2 },
    { home: 1, away: 2 },
  ]);
});

test("verde contra laranja usa o nome da cor", () => {
  assert.equal(teamColorName("#1b5e34"), "Verde");
  assert.equal(teamColorName("#c45c26"), "Laranja");
  assert.equal(versusLabel("#1b5e34", "#c45c26"), "Verde contra Laranja");
});

test("o time com mais gols na partida ganha", () => {
  assert.equal(partidaWinner(0, 1, 3, 1), 0);
  assert.equal(partidaWinner(0, 1, 1, 1), null);
});

test("quem mais ganhou no dia soma as partidas", () => {
  const wins = countWins(3, [{ winner: 0 }, { winner: 1 }, { winner: 0 }]);
  assert.deepEqual(wins, [2, 1, 0]);
  assert.deepEqual(mostWins(wins), [0]);
});

test("placar ao vivo só conta quem está em campo", () => {
  const score = liveScore(
    [{ playerId: "a" }, { playerId: "b" }, { playerId: "c" }],
    new Set(["a"]),
    new Set(["b"]),
  );
  assert.deepEqual(score, { home: 1, away: 1 });
});
