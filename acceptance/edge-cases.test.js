import assert from "node:assert/strict";
import { test } from "node:test";
import { north, seeded } from "../fixtures/calculators.js";
import { findDisagreements } from "../src/agreement-graph.js";
import { checkDoseRelations } from "../src/relations.js";
import { checkUnitGraph } from "../src/unit-graph.js";

const see = (implementation, caseId, value, extra) => ({ quantity: "q", implementation, caseId, value, ...extra });
const one = (table) => Object.entries(table).map(([name, value]) => see(name, "c0", value));
const edge = (from, to, factor, source = "a.js") => ({ from, to, factor, source });

test("A1 zero matches zero and floating-point dust", () => {
  assert.deepEqual(findDisagreements(one({ a: 0, b: 0, c: 0.1 + 0.2 - 0.3 })), []);
  assert.equal(findDisagreements(one({ a: 0, b: 0.01 })).length, 1);
});
test("A2 negative values are compared by size", () => {
  assert.deepEqual(findDisagreements(one({ a: -100, b: -100.1 })), []);
  assert.equal(findDisagreements(one({ a: -100, b: -200 })).length, 1);
  assert.equal(findDisagreements(one({ a: -5, b: 5 })).length, 1);
});
test("A3 no shared case is neither agreement nor disagreement", () => {
  assert.deepEqual(findDisagreements([see("a", "c1", 1), see("b", "c2", 99)]), []);
  const [bridge] = findDisagreements([see("a", "c1", 1), see("b", "c1", 2), see("c", "c2", 5)]);
  assert.equal(bridge.kind, "dispute");
  const [found] = findDisagreements([see("a", "c1", 1), see("b", "c1", 1), see("c", "c1", 1), see("d", "c1", 9), see("e", "c2", 5)]);
  assert.deepEqual([found.majority, found.outliers], [["a", "b", "c"], ["d"]]);
});
test("A4 nobody is blamed when an outsider still matches part of the group", () => {
  const [finding] = findDisagreements(one({ a: 100, b: 100.1, c: 100.2, d: 100.3, e: 100.65 }));
  assert.equal(finding.kind, "dispute");
  assert.deepEqual([finding.majority, finding.outliers], [[], []]);
});
test("A5 a declared rounding step is not a disagreement, a real gap still is", () => {
  const with3 = (c) => [see("a", "c0", 2.5), see("b", "c0", 2.5), see("c", "c0", c, { step: 1 })];
  assert.deepEqual(findDisagreements(with3(3)), []);
  assert.deepEqual(findDisagreements(with3(4))[0].outliers, ["c"]);
});
test("A6 worst is relative, prefers a refusal, and keeps every answer", () => {
  const rows = (c0, c1) => ["a", "b"].flatMap((n) => [see(n, "c0", 1), see(n, "c1", 1000)]).concat(see("c", "c0", c0), see("c", "c1", c1));
  assert.deepEqual(findDisagreements(rows(2, 1100))[0].worst, { caseId: "c0", values: { a: 1, b: 1, c: 2 } });
  assert.equal(findDisagreements(rows(2, "refused"))[0].worst.caseId, "c1");
});
test("A7 names are sorted whatever the input order", () => {
  const [finding] = findDisagreements(one({ z: 9, b: 1, y: 5, c: 1, a: 1 }));
  assert.deepEqual([finding.majority, finding.outliers], [["a", "b", "c"], ["y", "z"]]);
});
test("A8 a missing or duplicate answer stops the check", () => {
  for (const bad of [undefined, null, "12"]) assert.throws(() => findDisagreements(one({ a: 12, b: bad })), TypeError);
  assert.throws(() => findDisagreements([see("a", "c0", 1), see("a", "c0", 2)]), RangeError);
});
test("A9 the 0.5% boundary holds on both sides", () => {
  assert.deepEqual(findDisagreements(one({ a: 100, b: 99.52 })), []);
  assert.equal(findDisagreements(one({ a: 100, b: 99.4 })).length, 1);
  assert.deepEqual(findDisagreements(one({ a: 100, b: 95 }), { tolerance: 0.1 }), []);
});
test("U1 only edges in the loop are named, and the ratio is exact", () => {
  const bad = [edge("kg", "g", 1000), edge("g", "mg", 1000), edge("mg", "kg", 1e-7, "bad.js")];
  const [finding, ...rest] = checkUnitGraph([edge("t", "kg", 1000, "unrelated.js"), ...bad]);
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(finding.ratio - 10) < 1e-9);
  assert.deepEqual(new Set(finding.edges), new Set(bad));
});
test("U2 self-loops and parallel edges are loops", () => {
  assert.equal(checkUnitGraph([edge("kg", "kg", 1000)])[0].edges.length, 1);
  assert.deepEqual(checkUnitGraph([edge("kg", "kg", 1)]), []);
  assert.equal(checkUnitGraph([edge("kg", "g", 1000), edge("kg", "g", 100), edge("kg", "g", 10)]).length, 2);
});
test("U3 routes use kept edges in input order", () => {
  const edges = [edge("a", "b", 1), edge("b", "c", 1), edge("c", "d", 1), edge("d", "a", 2), edge("a", "c", 1)];
  const [finding, ...rest] = checkUnitGraph(edges);
  assert.equal(rest.length, 0);
  assert.deepEqual(new Set(finding.edges), new Set(edges.slice(0, 4)));
});
test("U4 a small but real conversion error is reported", () => {
  assert.equal(checkUnitGraph([edge("lb", "kg", 0.4536), edge("lb", "kg", 0.45)]).length, 1);
});
const DOSE = { caseId: "p", weight: 20, unit: "kg", mgPerKg: 10, perDay: 4, maxPerDay: 4000 };
test("R1 both relations give exact evidence, from kilogram cases too", () => {
  const [found, ...rest] = checkDoseRelations("seeded", seeded.dose, [DOSE]);
  assert.equal(rest.length, 0);
  assert.equal(found.relation, "unit-does-not-matter");
  assert.equal(found.caseId, "p");
  assert.ok(Math.abs(found.expected - 200) < 1e-9 && Math.abs(found.actual - 440.92452) < 1e-4);
});
test("R2 doses that add up to too little are reported as well", () => {
  const low = (c) => ({ ...north.dose(c), perDose: north.dose(c).perDose / 2 });
  assert.deepEqual(checkDoseRelations("low", low, [DOSE]).map((f) => f.relation), ["doses-add-up-to-day"]);
});
test("R3 an answer that is not a number stops the check", () => {
  for (const dose of [() => ({}), () => ({ perDose: Number.NaN, perDay: 1, times: 1 })]) assert.throws(() => checkDoseRelations("x", dose, [DOSE]), TypeError);
});
test("R4 floating-point dust between kg and lb is not a finding", () => {
  const cases = Array.from({ length: 200 }, (_, i) => ({ ...DOSE, caseId: `w${i}`, weight: (i + 1) * 0.1 }));
  assert.deepEqual(checkDoseRelations("north", north.dose, cases), []);
});
test("A10 two calculators that both return NaN do not agree", () => {
  assert.equal(findDisagreements(one({ a: Number.NaN, b: Number.NaN }))[0].kind, "dispute");
});
test("U5 the tolerance option is used, and every bad group is reported", () => {
  const pair = (a, b) => [edge(a, b, 1000), edge(a, b, 1020)];
  assert.equal(checkUnitGraph([...pair("kg", "g"), ...pair("L", "mL")]).length, 2);
  assert.deepEqual(checkUnitGraph(pair("kg", "g"), { tolerance: 0.05 }), []);
});
test("R5 a 1% error in the daily total is reported", () => {
  const off = (c) => ({ ...north.dose(c), perDay: north.dose(c).perDay * 1.01 });
  assert.equal(checkDoseRelations("off", off, [DOSE]).length, 1);
});
