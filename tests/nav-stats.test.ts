import { test } from "node:test";
import assert from "node:assert/strict";
import { activeTab } from "../shell/registry.ts";
import { stat } from "../lib/stats.ts";

test("sub-pages light their parent tab", () => {
  assert.equal(activeTab("/"), 0);
  assert.equal(activeTab("/session"), 2);
  assert.equal(activeTab("/arena/match"), 3);
  assert.equal(activeTab("/history"), 4);
});
test("profile and admin pages light no tab", () => {
  assert.equal(activeTab("/me"), -1);
  assert.equal(activeTab("/admin/import"), -1);
});
test("accuracy counts attempted questions only", () => {
  const counts = [{ topic_id: "a", difficulty: "easy", total: 10, unused: 6, incorrect: 1, bookmarked: 2 }];
  assert.deepEqual(stat(counts, ["a"]), { total: 10, attempted: 4, incorrect: 1, bookmarked: 2, accuracy: 75 });
  assert.equal(stat(counts, ["b"]).accuracy, null);
});
