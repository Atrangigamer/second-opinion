// Written before the module. Moves to test/ unchanged when the module lands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { findingsLabel } from "../src/findings-label.js";

test("the label uses the right number and plural", () => {
  const cases = [[0, "No new findings"], [1, "1 new finding"], [2, "2 new findings"], [101, "101 new findings"]];
  for (const [count, text] of cases) assert.equal(findingsLabel(count), text, `findingsLabel(${count})`);
});

test("a bad count is refused", () => {
  for (const count of [-1, 1.5, Number.NaN, "2", undefined]) assert.throws(() => findingsLabel(count), RangeError, `findingsLabel(${count})`);
});
