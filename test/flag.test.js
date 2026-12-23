import { test } from "node:test";
import assert from "node:assert/strict";
import { probe } from "../src/pinned.js";
test("pin both optional-flag deltas across synthetic seeds", () => {
  for (const seed of [1, 3, 6]) {
    for (const { inputs, excluded, included } of probe(seed).rows) {
        assert.equal(excluded[0], excluded[1]);
        assert.equal(excluded[1], excluded[2]);
        assert.equal(included[0] - excluded[0], -inputs.potassium);
        assert.equal(included[1] - excluded[1], inputs.potassium);
    }
  }
});
