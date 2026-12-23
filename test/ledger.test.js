import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { recordFindings } from "../src/ledger.js";

const finding = (quantity) => ({ kind: "dispute", quantity, majority: [], outliers: [], worst: { caseId: "c", values: { a: 1, b: 2 } } });
function ledger(t) {
  const dir = mkdtempSync(join(tmpdir(), "ledger-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "findings.json");
}
const names = (list) => list.map((item) => item.finding.quantity);

test("a finding is new once, then known, with a count of the runs that saw it", (t) => {
  const file = ledger(t);
  const first = recordFindings(file, [finding("gap")], "r0");
  assert.deepEqual([names(first.fresh), names(first.known)], [["gap"], []]);
  const second = recordFindings(file, [finding("gap"), finding("sodium")], "r1");
  assert.deepEqual([names(second.fresh), names(second.known)], [["sodium"], ["gap"]]);
  assert.equal(second.known[0].runs, 2);
  assert.equal(second.known[0].firstRun, "r0");
});

test("repeating a run after a crash gives the same answer and counts it once", (t) => {
  const file = ledger(t);
  const before = recordFindings(file, [finding("gap")], "r0");
  const saved = readFileSync(file, "utf8");
  assert.deepEqual(recordFindings(file, [finding("gap")], "r0"), before);
  assert.equal(readFileSync(file, "utf8"), saved);
});

test("the same finding twice in one run is one finding", (t) => {
  assert.equal(recordFindings(ledger(t), [finding("gap"), finding("gap")], "r0").fresh.length, 1);
});

test("no findings is a quiet round, and a damaged ledger stops the run", (t) => {
  const file = ledger(t);
  assert.deepEqual(recordFindings(file, [], "r0"), { fresh: [], known: [] });
  writeFileSync(file, "{");
  assert.throws(() => recordFindings(file, [finding("gap")], "r1"), /not valid JSON/);
  assert.equal(readFileSync(file, "utf8"), "{");
});
