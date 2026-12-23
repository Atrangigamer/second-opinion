import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkout } from "../src/gate.js";
import { probe } from "../src/pinned.js";
import { askTirion, validateDraft } from "../src/proof.js";

test("the checkout reports its real commit", { skip: !existsSync(".git") }, () => {
  const { revision, dirty } = checkout();
  assert.match(revision, /^[0-9a-f]{40}$/);
  assert.equal(typeof dirty, "boolean");
});

// A shell script stands in for Tirion, so this checks how it is called, not what it writes.
test("Tirion gets restricted access and one repair attempt", { skip: process.platform === "win32" }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "fake-tirion-"));
  const before = process.env.TIRION_BIN;
  t.after(() => {
    if (before === undefined) delete process.env.TIRION_BIN; else process.env.TIRION_BIN = before;
    rmSync(dir, { recursive: true, force: true });
  });
  delete process.env.TIRION_BIN;
  await assert.rejects(askTirion([]), /TIRION_BIN/);

  const calls = join(dir, "calls");
  process.env.TIRION_BIN = join(dir, "tirion");
  const script = ["#!/bin/sh", `echo "$*" >> '${calls}'`, "case \"$*\" in *Repair:*)",
    "echo 'assert.equal(excluded[0], excluded[1]);'", "echo 'assert.equal(excluded[1], excluded[2]);'",
    "echo 'assert.equal(included[0] - excluded[0], -inputs.potassium);'",
    "echo 'assert.equal(included[1] - excluded[1], inputs.potassium);';;", "*) echo incomplete;;", "esac", ""];
  writeFileSync(process.env.TIRION_BIN, script.join("\n"));
  chmodSync(process.env.TIRION_BIN, 0o700);
  const { rows } = probe(0);
  assert.ok(validateDraft(await askTirion(rows), rows));
  const log = readFileSync(calls, "utf8");
  assert.equal(log.match(/--access manual --prompt-permission-mode fail-on-ask/g).length, 2);
});
