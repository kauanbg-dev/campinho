import assert from "node:assert/strict";
import test from "node:test";
import {
  formatKickoff,
  formatMatchLabel,
  nextMatchDate,
  nextPlayedOn,
  todayIso,
} from "./schedule.ts";

const zone = "America/Sao_Paulo";

test("próxima quinta ainda nesta semana", () => {
  const now = new Date("2026-12-02T15:00:00-03:00");
  assert.equal(todayIso(now, zone), "2026-12-02");
  assert.equal(nextPlayedOn(4, "19:00", now, zone), "2026-12-03");
});

test("no dia do jogo, antes do horário, a pelada é hoje", () => {
  const now = new Date("2026-12-03T18:59:00-03:00");
  assert.equal(nextPlayedOn(4, "19:00", now, zone), "2026-12-03");
});

test("no horário do jogo, abre a semana seguinte", () => {
  const now = new Date("2026-12-03T19:00:00-03:00");
  assert.equal(nextPlayedOn(4, "19:00", now, zone), "2026-12-10");
});

test("domingo de noite vai para o domingo seguinte", () => {
  const now = new Date("2026-12-06T21:00:00-03:00");
  assert.equal(nextPlayedOn(0, "09:00", now, zone), "2026-12-13");
});

test("encerrar tarde não reabre uma data que já passou", () => {
  assert.equal(nextMatchDate(4, "2026-12-03", "2026-12-12"), "2026-12-17");
});

test("encerrar no dia abre a próxima semana", () => {
  assert.equal(nextMatchDate(4, "2026-12-03", "2026-12-03"), "2026-12-10");
});

test("rótulos em português", () => {
  assert.equal(formatMatchLabel("2026-12-03", 4), "Quinta, 3 de dez");
  assert.equal(formatKickoff("19:00"), "19h");
  assert.equal(formatKickoff("19:30"), "19h30");
});
