// Adapted from Tirion's local draft. Corrected schema and enforced strict assertions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findDisagreements } from "../src/agreement-graph.js";

test("two documented rounding steps cover 0.09 but not 0.11", () => {
  const observations = [
    { quantity: "q", caseId: "pair", implementation: "a", value: 11, step: 0.1 },
    { quantity: "q", caseId: "pair", implementation: "b", value: 11.09, step: 0.1 }
  ];
  const result1 = findDisagreements(observations, { tolerance: 0 });
  assert.deepEqual(result1, []);
  observations[1].value = 11.11;
  const result2 = findDisagreements(observations, { tolerance: 0 });
  assert.equal(result2[0].kind, "dispute");
});
