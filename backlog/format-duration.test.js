// Written before the module. Moves to test/ unchanged when the module lands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDuration } from "../src/format-duration.js";

test("durations are rounded down to short text", () => {
  const cases = [[0, "0 s"], [999, "0 s"], [45000, "45 s"], [59999, "59 s"], [60000, "1 min"], [330000, "5 min"],
    [3599999, "59 min"], [3600000, "1 h 0 min"], [7500000, "2 h 5 min"], [90000000, "25 h 0 min"]];
  for (const [ms, text] of cases) assert.equal(formatDuration(ms), text, `formatDuration(${ms})`);
});

test("a bad duration is refused", () => {
  for (const ms of [-1, Number.NaN, Infinity, "5", undefined]) assert.throws(() => formatDuration(ms), RangeError, `formatDuration(${ms})`);
});
