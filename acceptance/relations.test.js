import assert from "node:assert/strict";
import { test } from "node:test";
import { north, seeded, south } from "../fixtures/calculators.js";
import { findDisagreements } from "../src/agreement-graph.js";
import { checkDoseRelations } from "../src/relations.js";

const CASES = [
  { caseId: "plain", weight: 20, unit: "kg", mgPerKg: 10, perDay: 4, maxPerDay: 4000 },
  { caseId: "pounds", weight: 44, unit: "lb", mgPerKg: 10, perDay: 4, maxPerDay: 4000 },
  { caseId: "over-limit", weight: 20, unit: "kg", mgPerKg: 60, perDay: 4, maxPerDay: 4000 }
];

test("correct calculators keep every relation", () => {
  for (const calculator of [north, south]) assert.deepEqual(checkDoseRelations("ok", calculator.dose, CASES), []);
});

test("doses that add up to more than the stated day are reported", () => {
  const found = checkDoseRelations("seeded", seeded.dose, CASES).filter((f) => f.relation === "doses-add-up-to-day");
  assert.deepEqual(found.map((f) => f.caseId), ["over-limit"]);
  assert.equal(found[0].expected, 4000);
  assert.equal(found[0].actual, 4800);
});

test("the same patient in kilograms and pounds must get the same dose", () => {
  const found = checkDoseRelations("seeded", seeded.dose, CASES).filter((f) => f.relation === "unit-does-not-matter");
  assert.ok(found.length > 0);
  assert.ok(found.every((f) => f.implementation === "seeded" && f.actual > f.expected));
});

test("the seeded calculator is the outlier among the three", () => {
  const observations = Object.entries({ north, south, seeded }).flatMap(([implementation, { dose }]) =>
    CASES.map((c) => ({ quantity: "single dose", caseId: c.caseId, implementation, value: dose(c).perDose })));
  const [finding] = findDisagreements(observations);
  assert.deepEqual(finding.outliers, ["seeded"]);
  assert.equal(finding.worst.caseId, "pounds");
});
