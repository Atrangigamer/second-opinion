import assert from "node:assert/strict";
import { test } from "node:test";
import { fingerprint } from "../src/fingerprint.js";

const finding = (extra = {}) => ({ kind: "dispute", quantity: "gap", majority: [], outliers: [], worst: { caseId: "K-5", values: { a: 11, b: 21 } }, ...extra });

test("the same disagreement keeps its fingerprint when only the numbers change", () => {
  const first = fingerprint(finding());
  assert.match(first, /^[0-9a-f]{64}$/);
  assert.equal(fingerprint(finding({ worst: { caseId: "K-3", values: { b: 26, a: 18 } } })), first);
});

test("another quantity, kind or set of libraries is another finding", () => {
  const all = [
    finding(),
    finding({ quantity: "sodium" }),
    finding({ kind: "outlier", majority: ["b"], outliers: ["a"] }),
    finding({ worst: { caseId: "K-5", values: { a: 11, c: 21 } } })
  ].map(fingerprint);
  assert.equal(new Set(all).size, 4);
});

test("who is blamed matters, the order of names does not", () => {
  const blame = (majority, outliers) => fingerprint(finding({ kind: "outlier", majority, outliers, worst: { caseId: "x", values: { a: 1, b: 1, c: 2 } } }));
  assert.notEqual(blame(["a", "b"], ["c"]), blame(["a", "c"], ["b"]));
  assert.equal(blame(["a", "b"], ["c"]), blame(["b", "a"], ["c"]));
});
