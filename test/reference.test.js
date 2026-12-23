import assert from "node:assert/strict";
import { test } from "node:test";
import { compareWithReference, expectedAnionGap, expectedIdealWeight } from "../src/reference.js";

const inputs = { sodium: 140, chloride: 104, bicarbonate: 24, potassium: 4 };
const dispute = { kind: "dispute", quantity: "gap", worst: { caseId: "K-4", values: { a: 8, b: 16 } } };

test("potassium counts as a positive ion only when it is included", () => {
  assert.equal(expectedAnionGap(inputs, false), 12);
  assert.equal(expectedAnionGap(inputs, true), 16);
});

test("a missing or invalid input is refused, not guessed", () => {
  for (const potassium of [undefined, Number.NaN, "4"]) assert.throws(() => expectedAnionGap({ ...inputs, potassium }, true), TypeError);
  assert.equal(expectedAnionGap({ ...inputs, potassium: undefined }, false), 12);
});

test("the reference names who differs, and always asks for a person", () => {
  assert.deepEqual(compareWithReference(dispute, 16), { expected: 16, matches: ["b"], differs: ["a"], status: "needs-review" });
  assert.deepEqual(compareWithReference(dispute, 99).differs, ["a", "b"]);
});

test("the documented 0.5% tolerance applies, and zero is handled", () => {
  const near = { ...dispute, worst: { caseId: "x", values: { a: 100.4, b: 101 } } };
  assert.deepEqual(compareWithReference(near, 100).matches, ["a"]);
  assert.deepEqual(compareWithReference({ ...dispute, worst: { caseId: "z", values: { a: 0, b: 1 } } }, 0).matches, ["a"]);
});

test("with no reference value nobody is named", () => {
  for (const missing of [undefined, Number.NaN]) {
    assert.deepEqual(compareWithReference(dispute, missing), { matches: [], differs: [], status: "no-reference" });
  }
});

test("the weight formula has no value below 60 inches", () => {
  assert.equal(expectedIdealWeight({ heightCm: 152.4, sex: "male" }), 50);
  assert.ok(Math.abs(expectedIdealWeight({ heightCm: 177.8, sex: "female" }) - 68.5) < 1e-9);
  assert.equal(expectedIdealWeight({ heightCm: 150, sex: "male" }), undefined);
  assert.throws(() => expectedIdealWeight({ heightCm: 170, sex: "?" }), TypeError);
  assert.throws(() => expectedIdealWeight({ sex: "male" }), TypeError);
});
