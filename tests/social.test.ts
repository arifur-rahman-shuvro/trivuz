import { test } from "node:test";
import assert from "node:assert/strict";
import { byRating, showId } from "../lib/social.ts";

const card = (name: string, rating: number, games: number) => ({ id: name, name, avatar: null, level: null, rating, games });

test("friends are ordered by rank, unranked last", () => {
  assert.deepEqual(byRating([card("new", 1900, 1), card("low", 900, 8), card("high", 1300, 6)], 5).map((c) => c.name), ["high", "low", "new"]);
  assert.equal(showId("ABCD2345"), "ABCD-2345");
});
