import { test } from "node:test";
import assert from "node:assert/strict";
import { probe } from "../src/pinned.js";
test("extracted functions agree on common path and diverge with the optional flag", () => {
  const result = probe(0);
  assert.equal(result.findings.length,1);
  assert.equal(result.findings[0].kind,"dispute");
  for (const { inputs, excluded, included } of result.rows) {
    assert.equal(new Set(excluded).size,1);
    assert.equal(included[1] - included[0],2 * inputs.potassium);
  }
});
