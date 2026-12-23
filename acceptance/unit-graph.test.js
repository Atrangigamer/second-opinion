import assert from "node:assert/strict";
import { test } from "node:test";
import { checkUnitGraph } from "../src/unit-graph.js";

const edge = (from, to, factor, source = "a.js") => ({ from, to, factor, source });

test("conversions that agree produce no findings, in either direction", () => {
  const edges = [edge("kg", "g", 1000), edge("g", "mg", 1000), edge("kg", "mg", 1e6), edge("mg", "g", 0.001)];
  assert.deepEqual(checkUnitGraph(edges), []);
});

test("a loop that does not return to its start is reported with every edge in it", () => {
  const [finding, ...rest] = checkUnitGraph([edge("kg", "g", 1000), edge("g", "mcg", 1e6), edge("kg", "mcg", 1e6, "bad.js")]);
  assert.equal(rest.length, 0);
  assert.equal(finding.kind, "unit-loop");
  // Going kg -> g -> mcg gives 1e9 and kg -> mcg gives 1e6, so the paths differ 1000 times.
  assert.ok(Math.abs(finding.ratio - 1000) < 1e-6);
  assert.equal(finding.edges.length, 3); // the loop is known; which edge is wrong is not
});

test("ratio is always 1 or more, whichever way round the edges are given", () => {
  const [finding] = checkUnitGraph([edge("lb", "kg", 0.45359237), edge("kg", "lb", 0.45359237)]);
  assert.ok(finding.ratio > 4.8 && finding.ratio < 4.9);
});

test("ordinary rounding of a factor is tolerated, and separate unit families are all checked", () => {
  assert.deepEqual(checkUnitGraph([edge("lb", "kg", 0.4536), edge("kg", "lb", 2.2046)]), []);
  assert.equal(checkUnitGraph([edge("kg", "g", 1000), edge("L", "mL", 1000), edge("mL", "L", 0.01)]).length, 1);
});

test("a factor that is zero, negative or not a number is refused", () => {
  for (const factor of [0, -1, Number.NaN, Infinity]) assert.throws(() => checkUnitGraph([edge("kg", "g", factor)]), RangeError);
});
