import { test } from "node:test";
import assert from "node:assert/strict";
import { audit, summarize } from "../src/audit.js";
test("shared adapter fault survives voting but fails a unit invariant", () => {
  for (let seed = 0; seed < 100; seed++) {
    const a = audit(seed, false);
    assert.deepEqual(a.shared.disagreements, []);
    assert.deepEqual(new Set(a.shared.violations.map(v => v.implementation)), new Set(["alpha","beta","gamma"]));
    assert.deepEqual(a.clean, { disagreements: [], violations: [] });
    assert.deepEqual(a.normal.disagreements[0].outliers, ["seeded"]);
    assert.equal(JSON.parse(summarize(a)).conversionLoops[0].ratio, 1000);
  }
  assert.throws(() => audit(-1));
});

