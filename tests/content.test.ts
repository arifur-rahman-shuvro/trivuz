import { test } from "node:test";
import assert from "node:assert/strict";
import { blocks } from "../lib/blocks.ts";
import { optionOrder } from "../lib/shuffle.ts";

test("text, image and table are separated", () => {
  const b = blocks("Look:\n![figure](https://x.co/a.png)\n| x | y |\n|---|---|\n| 1 | 2 |\nThen");
  assert.deepEqual(b.map((x) => x.type), ["text", "image", "table", "text"]);
  assert.deepEqual((b[2] as { rows: string[][] }).rows, [["x", "y"], ["1", "2"]]);
});
test("only https pictures are shown", () => {
  assert.deepEqual(blocks("![a](javascript:alert(1))").map((x) => x.type), ["text"]);
  assert.equal(blocks("$|x|$ is a modulus")[0].type, "text");
});
test("shuffle is stable and keeps every option", () => {
  const o = ["a", "b", "c", "d"];
  assert.deepEqual(optionOrder("s:1", o), optionOrder("s:1", o));
  assert.deepEqual([...optionOrder("s:1", o)].sort(), [0, 1, 2, 3]);
  assert.ok(new Set(Array.from({ length: 20 }, (_, i) => optionOrder(`s:${i}`, o).join())).size > 3);
  assert.deepEqual(optionOrder("s:1", ["a", "b", "c", "All of the above"]), [0, 1, 2, 3]);
});
