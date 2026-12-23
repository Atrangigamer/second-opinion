import assert from "node:assert/strict";
import { test } from "node:test";
import { probe, probeWeight, SHORT_HEIGHT } from "../src/pinned.js";
import { expectedIdealWeight } from "../src/reference.js";

test("the weight libraries agree with the formula where it is defined and split where it is not", () => {
  for (const seed of [0, 1, 7, 9, 100]) {
    const { rows, findings } = probeWeight(seed);
    assert.deepEqual(findings.map((finding) => [finding.kind, finding.quantity]), [["dispute", SHORT_HEIGHT]]);
    const tall = rows.filter(({ inputs }) => inputs.heightCm > 152.4);
    assert.equal(tall.length, 4);
    for (const { inputs, values } of tall) {
      for (const value of values) assert.ok(Math.abs(value - expectedIdealWeight(inputs)) <= 0.05 + 1e-9);
    }
  }
});

test("different seeds change every pinned input, and seed 0 still matches the saved evidence", () => {
  const of = (seed) => probe(seed).rows[0].inputs;
  assert.deepEqual(of(0), { sodium: 140, chloride: 100, bicarbonate: 24, potassium: 3 });
  for (const name of ["sodium", "chloride", "bicarbonate"]) assert.notEqual(of(1)[name], of(0)[name]);
});
