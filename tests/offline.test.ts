import { test } from "node:test";
import assert from "node:assert/strict";
import { filterPack, firstOpen, images, type OfflineQuestion } from "../lib/offlinePack.ts";

const q = (id: string, extra: Partial<OfflineQuestion> = {}) => ({ version_id: id, subject: "Physics", due: false, bookmarked: false, stem: "s", ...extra }) as OfflineQuestion;

test("filters and resumes a downloaded pack", () => {
  const list = [q("a", { due: true }), q("b", { bookmarked: true, subject: "Chemistry" }), q("c")];
  assert.deepEqual(filterPack(list, "due").map((x) => x.version_id), ["a"]);
  assert.deepEqual(filterPack(list, "saved").map((x) => x.version_id), ["b"]);
  assert.deepEqual(filterPack(list, "Physics").map((x) => x.version_id), ["a", "c"]);
  assert.equal(firstOpen(list, { a: 1 }), 1);
  assert.equal(firstOpen(list, { a: 1, b: 0, c: 2 }), 0);
});

test("finds pictures to download", () => {
  const list = [q("a", { stimulus: "See ![figure](https://x.test/a.png)\nand ![two](https://x.test/b.webp)" }), q("b", { stem: "![figure](https://x.test/a.png)" })];
  assert.deepEqual(images(list), ["https://x.test/a.png", "https://x.test/b.webp"]);
});
