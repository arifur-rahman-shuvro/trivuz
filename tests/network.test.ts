import test from "node:test";
import assert from "node:assert/strict";
import { barycentric, buildNetwork, CORNERS, HOLD, INTRO, nextTier, phase, startTier, STATES } from "../lib/network.ts";

const net = buildNetwork();

test("every state keeps the three corners and stays inside the triangle", () => {
  assert.equal(net.states.length, STATES.length);
  for (const [s, state] of net.states.entries()) {
    for (let i = 0; i < net.nodes.length; i++) {
      assert.ok(Math.min(...barycentric(state[i * 3], state[i * 3 + 1])) > -1e-4, `${STATES[s]} node ${i} left the triangle`);
    }
    CORNERS.forEach((c, i) => assert.ok(Math.hypot(state[i * 3] - c[0], state[i * 3 + 1] - c[1]) < 1e-5));
  }
});

test("the network is deterministic, connected and reachable from the corners", () => {
  assert.deepEqual(buildNetwork().edges, net.edges);
  assert.ok(net.nodes.length > 150);
  net.adjacent.forEach((edges, i) => assert.ok(edges.length, `node ${i} has no connection`));
  assert.ok(net.edges.every((e) => Number.isFinite(e.dist)));
});

test("morphing is continuous and keeps returning to the mark", () => {
  let previous = phase(0);
  for (let t = 0; t < 120; t += .02) {
    const now = phase(t);
    // At a change of segment the old target must be the new start.
    if (now.from !== previous.from || now.to !== previous.to) assert.equal(now.from, previous.to);
    previous = now;
  }
  assert.equal(phase(INTRO + HOLD * 2.9).to, 0);
});

test("quality steps down only when frames are slow", () => {
  assert.equal(startTier(8, 8, 1440), 2);
  assert.equal(startTier(8, 4, 390), 1);
  assert.equal(startTier(4, 2, 390), 0);
  assert.equal(startTier(8, 8, 1440, true), 0);
  assert.equal(nextTier(2, 16), 2);
  assert.equal(nextTier(2, 40), 1);
  assert.equal(nextTier(0, 40), 0);
});
