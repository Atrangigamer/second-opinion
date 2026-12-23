import assert from "node:assert/strict";
import { test } from "node:test";
import { probeArea } from "../src/pinned.js";
import { expectedSurfaceArea } from "../src/reference.js";

test("both surface-area functions agree with each other and with the published formula", () => {
  for (const seed of [0, 1, 9, 73]) {
    const { rows, findings } = probeArea(seed);
    assert.deepEqual(findings, []);
    assert.equal(rows.length, 4);
    for (const { inputs, values } of rows) {
      assert.equal(values.length, 2);
      for (const value of values) assert.ok(Math.abs(value - expectedSurfaceArea(inputs)) <= 0.005 + 1e-9);
    }
  }
});

test("the surface-area formula matches a value worked out by hand and refuses bad input", () => {
  assert.ok(Math.abs(expectedSurfaceArea({ weightKg: 80, heightCm: 180 }) - 2) < 1e-9);
  assert.throws(() => expectedSurfaceArea({ weightKg: 80 }), TypeError);
});
