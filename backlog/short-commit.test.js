// Written before the module. Moves to test/ unchanged when the module lands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shortCommit } from "../src/short-commit.js";

test("a full commit id becomes 7 lower-case characters", () => {
  assert.equal(shortCommit("68ab8537efa867b93e39b5a9812b99660c9f7f52"), "68ab853");
  assert.equal(shortCommit("CC1337974A624E46D18E807B174A4D632410AD06"), "cc13379");
});

test("anything else is refused", () => {
  for (const bad of ["68ab853", "", "z".repeat(40), "a".repeat(41), 7, undefined]) assert.throws(() => shortCommit(bad), RangeError, `shortCommit(${bad})`);
});
