import assert from "node:assert/strict";
import test from "node:test";
import { presentVests } from "./vests.ts";

test("quem já lavou sai do próximo sorteio", () => {
  const inside = [
    { id: "a", name: "Ana" },
    { id: "b", name: "Bia" },
    { id: "c", name: "Caio" },
  ];
  const view = presentVests(inside, [{ id: "a", name: "Ana" }]);
  assert.equal(view.holder?.id, "a");
  assert.deepEqual(
    view.eligible.map((person) => person.id),
    ["b", "c"],
  );
});
