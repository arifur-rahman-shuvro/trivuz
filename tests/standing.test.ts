import { test } from "node:test";
import assert from "node:assert/strict";
import { standing } from "../lib/stats.ts";

test("a topic is not judged on a handful of answers", () => {
  assert.equal(standing({ attempted: 0, incorrect: 0 }), "Not started");
  assert.equal(standing({ attempted: 4, incorrect: 0 }), "Too early to say");
  assert.equal(standing({ attempted: 5, incorrect: 0 }), "Building");
  assert.equal(standing({ attempted: 20, incorrect: 1 }), "Strong");
  assert.equal(standing({ attempted: 20, incorrect: 12 }), "Needs work");
});
