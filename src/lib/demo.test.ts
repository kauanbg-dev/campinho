import assert from "node:assert/strict";
import test from "node:test";
import { applyAddNames, applyClose, applyDraw, applyDrawVest, applyEndPartida, applyGoal, applyKeeper, applyMaxPlayers, applyRemovePlayer, applyRename, applyResetVests, applyTeamCount, applyRsvp, demoGroup } from "./demo.ts";

test("lista cheia recusa mais um nome", () => {
  const group = demoGroup();
  group.maxPlayers = group.match.inside.length;
  const step = applyRsvp(
    {
      ...group,
      you: { id: "teo", name: "Teo" },
    },
    "in",
  );
  assert.equal(step.error, "A lista está cheia. Espera alguém desistir.");
  assert.equal(step.group.match.inside.length, group.match.inside.length);
});

test("gol sobe o ranking de quem marcou", () => {
  const before = demoGroup().ranking.find((row) => row.id === "lena")?.goals ?? 0;
  const step = applyGoal(demoGroup(), "lena");
  const after = step.group.ranking.find((row) => row.id === "lena")?.goals ?? 0;
  assert.equal(after, before + 1);
  assert.equal(step.group.match.goals.at(-1)?.playerName, "Lena");
});

test("sorteio com 4 na linha fecha 2 times numerados", () => {
  const step = applyDraw(demoGroup());
  const teams = step.group.draw?.teams ?? [];
  const names = teams.flatMap((team) => team.players.map((person) => person.name)).sort();
  assert.equal(teams.length, 2);
  assert.deepEqual(
    teams.map((team) => team.players.map((person) => person.shirt)),
    [
      [1, 2, 3, 4],
      [1, 2, 3, 4],
    ],
  );
  assert.deepEqual(names, ["Bia", "Caio", "Duda", "Hugo", "Lena", "Nina", "Pedro", "Rafa"]);
  assert.equal(step.group.draw?.leftover.length, 0);
});

test("5 times com 8 confirmados não sorteia", () => {
  const ready = applyTeamCount(demoGroup(), 5);
  const step = applyDraw(ready.group);
  assert.match(step.error ?? "", /Ainda não fecha/);
  assert.equal(ready.group.draw?.outdated, true);
});

test("quem está na lista põe nome", () => {
  const step = applyAddNames({ ...demoGroup(), youAreOwner: false }, "Juca, Lila e Teo");
  const names = step.group.match.inside.map((person) => person.name);
  assert.ok(names.includes("Juca"));
  assert.ok(names.includes("Lila"));
  assert.ok(names.includes("Teo"));
  assert.equal(step.group.match.waiting.length, 0);
  const blocked = applyAddNames({ ...demoGroup(), you: null }, "Juca");
  assert.match(blocked.error ?? "", /lista/);
});

test("quem está na lista pode mudar as vagas", () => {
  const step = applyMaxPlayers({ ...demoGroup(), youAreOwner: false }, 18);
  assert.equal(step.group.maxPlayers, 18);
  const blocked = applyMaxPlayers({ ...demoGroup(), you: null }, 18);
  assert.match(blocked.error ?? "", /lista/);
});

test("3 times repartem os oito confirmados", () => {
  const ready = applyTeamCount(demoGroup(), 3);
  const step = applyDraw(ready.group);
  const sizes = (step.group.draw?.teams ?? []).map((team) => team.players.length).sort((a, b) => a - b);
  assert.deepEqual(sizes, [2, 3, 3]);
});

test("o número sorteado é de alguém do time", () => {
  const step = applyKeeper(demoGroup(), 0);
  const shirts = step.group.draw?.teams[0]?.players.map((person) => person.shirt) ?? [];
  assert.ok(shirts.includes(step.group.draw?.teams[0]?.keeperShirt ?? 0));
});

test("corrige o nome e tira quem entrou errado", () => {
  const renamed = applyRename(demoGroup(), "teo", "Teo Silva");
  assert.equal(renamed.group.match.waiting.find((person) => person.id === "teo")?.name, "Teo Silva");
  const taken = applyRename(demoGroup(), "teo", "Caio");
  assert.match(taken.error ?? "", /já está/);
  const removed = applyRemovePlayer(demoGroup(), "teo");
  assert.equal(removed.group.match.waiting.some((person) => person.id === "teo"), false);
  assert.equal(removed.group.ranking.some((row) => row.id === "teo"), false);
  const self = applyRemovePlayer(demoGroup(), "caio");
  assert.equal(self.group.you, null);
});

test("quem já lavou o colete não sai de novo", () => {
  const first = applyDrawVest(demoGroup());
  const holder = first.group.vests.holder;
  assert.ok(holder);
  assert.equal(first.group.vests.washed.some((person) => person.id === holder.id), true);
  assert.equal(first.group.vests.eligible.some((person) => person.id === holder.id), false);
  let group = first.group;
  for (let step = 0; step < 20 && group.vests.eligible.length > 0; step += 1) {
    group = applyDrawVest(group).group;
  }
  assert.equal(group.vests.eligible.length, 0);
  const blocked = applyDrawVest(group);
  assert.match(blocked.error ?? "", /já lavou/);
  const reset = applyResetVests(group);
  assert.equal(reset.group.vests.washed.length, 0);
  assert.equal(reset.group.vests.eligible.length, reset.group.match.inside.length);
});

test("encerrar zera a lista e guarda os gols", () => {
  const step = applyClose(demoGroup());
  assert.equal(step.group.match.playedOn, "2026-12-10");
  assert.equal(step.group.match.inside.length, 0);
  assert.equal(step.group.match.goals.length, 0);
  assert.equal(step.group.match.waiting.length, 10);
  assert.deepEqual(step.group.history[0]?.scorers, ["Caio", "Lena", "Caio"]);
  assert.deepEqual(step.group.history[0]?.winners, [0]);
  assert.deepEqual(
    step.group.history[0]?.teams[0]?.players.map((person) => person.name),
    ["Caio", "Lena", "Pedro", "Bia"],
  );
});

test("encerrar a partida marca o time que fez mais gols", () => {
  const step = applyEndPartida(demoGroup());
  assert.equal(step.group.pitch?.results[0]?.winner, 0);
  assert.equal(step.group.pitch?.wins[0], 1);
  assert.equal(step.group.pitch?.liveHome, 0);
});

test("gol no ranking leva a data do jogo", () => {
  const step = applyGoal(demoGroup(), "nina");
  const days = step.group.ranking.find((row) => row.id === "nina")?.goalDays ?? [];
  assert.equal(days[0]?.playedOn, "2026-12-03");
  assert.equal(days[0]?.count, 1);
});
