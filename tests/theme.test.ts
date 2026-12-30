import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../scripts/dark-theme.mjs";

test("the night styles are up to date with the Light styles (run `npm run theme`)", () => {
  const lf = (s: string) => s.replace(/\r/g, "");
  assert.equal(lf(readFileSync("app/dark.generated.css", "utf8")), lf(build()));
});
