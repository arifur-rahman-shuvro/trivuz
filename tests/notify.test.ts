import { test } from "node:test";
import assert from "node:assert/strict";
import { quiet } from "../lib/notify.ts";

test("quiet hours can cross midnight", () => {
  const p = { quiet_from: 22, quiet_to: 7 };
  assert.equal(quiet(p, 23), true);
  assert.equal(quiet(p, 3), true);
  assert.equal(quiet(p, 7), false);
  assert.equal(quiet({}, 3), false);
  assert.equal(quiet({ quiet_from: 9, quiet_to: 11 }, 10), true);
});
