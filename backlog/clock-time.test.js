// Written before the module. Moves to test/ unchanged when the module lands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clockTime } from "../src/clock-time.js";

test("a UTC stamp becomes a short time", () => {
  assert.equal(clockTime("2026-12-23T16:08:46.874Z"), "16:08 UTC");
  assert.equal(clockTime("2026-12-24T00:00:00Z"), "00:00 UTC");
});

test("anything else is refused", () => {
  for (const bad of ["16:08", "", "2026-12-23T16:08:46+05:30", "2026-12-23", 5, undefined]) assert.throws(() => clockTime(bad), RangeError, `clockTime(${bad})`);
});
