import assert from "node:assert/strict";
import { test } from "node:test";
import { findDisagreements } from "../src/agreement-graph.js";

const rows = (quantity, table) =>
  Object.entries(table).flatMap(([implementation, values]) => values.map((value, i) => ({ quantity, caseId: `c${i}`, implementation, value })));

test("implementations that agree within tolerance produce no findings", () => {
  assert.deepEqual(findDisagreements(rows("dose", { a: [100, 50], b: [100.1, 50], c: [100, 50.02] })), []);
});

test("one against a strict majority is an outlier, with its worst case as evidence", () => {
  const [finding, ...rest] = findDisagreements(rows("dose", { a: [100, 50], b: [100, 50], c: [101, 110] }));
  assert.equal(rest.length, 0);
  assert.equal(finding.kind, "outlier");
  assert.deepEqual(finding.outliers, ["c"]);
  assert.deepEqual(finding.majority, ["a", "b"]);
  assert.equal(finding.worst.caseId, "c1");
  assert.equal(finding.worst.values.c, 110);
});

test("with no strict majority nobody is blamed", () => {
  for (const table of [{ a: [1], b: [2] }, { a: [1], b: [1], c: [2], d: [2] }, { a: [1], b: [2], c: [3] }]) {
    const [finding] = findDisagreements(rows("sodium", table));
    assert.equal(finding.kind, "dispute");
    assert.deepEqual(finding.outliers, []);
  }
});

test("a chain of near matches is not a majority", () => {
  // a~b and b~c, but a and c differ by more than the tolerance: agreement must be mutual.
  const [finding] = findDisagreements(rows("dose", { a: [100], b: [100.4], c: [100.8] }), { tolerance: 0.005 });
  assert.equal(finding.kind, "dispute");
});

test("NaN never agrees, but refusing the same input does", () => {
  const [finding] = findDisagreements(rows("gap", { a: [12], b: [12], c: [Number.NaN] }));
  assert.deepEqual(finding.outliers, ["c"]);
  assert.deepEqual(findDisagreements(rows("gap", { a: ["refused"], b: ["refused"] })), []);
  const [refusal] = findDisagreements(rows("gap", { a: ["refused"], b: ["refused"], c: [12] }));
  assert.deepEqual(refusal.outliers, ["c"]);
});

test("quantities are compared separately, and a lone implementation has no second opinion", () => {
  const found = findDisagreements([...rows("x", { a: [1], b: [1] }), ...rows("y", { a: [9], b: [1] }), ...rows("z", { a: [5] })]);
  assert.deepEqual(found.map((f) => f.quantity), ["y"]);
});
