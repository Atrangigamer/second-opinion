// Written before the module. Moves to test/ unchanged when the module lands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { agreementLabel } from "../src/agreement-label.js";

test("the label says how many agree", () => {
  const cases = [[3, 3, "all 3 agree"], [0, 3, "none of 3 agree"], [1, 3, "1 of 3 agree"], [2, 5, "2 of 5 agree"], [1, 1, "all 1 agree"]];
  for (const [agree, total, text] of cases) assert.equal(agreementLabel(agree, total), text, `agreementLabel(${agree}, ${total})`);
});

test("impossible counts are refused", () => {
  for (const [agree, total] of [[-1, 3], [4, 3], [0, 0], [1.5, 3], ["1", 3], [1, undefined]]) assert.throws(() => agreementLabel(agree, total), RangeError, `agreementLabel(${agree}, ${total})`);
});
