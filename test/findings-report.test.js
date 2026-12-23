import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { audit } from "../src/audit.js";
import { createTools } from "../src/crew.js";

test("the morning report separates new findings from old ones and checks the formula", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "report-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const config = { outputDir: join(dir, "output"), stateDir: join(dir, "state"), findingsFile: join(dir, "findings.json") };
  const publish = createTools(config).find((tool) => tool.name === "publish_local");
  const save = async (runId, seed) => {
    await publish.execute({ runId, packet: audit(seed), digest: "FLAG UNITS TOTAL LOOP", review: "", verification: "" }, {});
    return readFileSync(join(config.outputDir, `${runId}.md`), "utf8");
  };
  const first = await save("r0", 0);
  assert.match(first, /^- New this run: 2\. Seen before: 0\.$/m);
  assert.match(first, /^- anion gap, potassium included: 1 of 2 implementations differ from the published formula\. Needs review\.$/m);
  assert.match(first, /^- ideal body weight, below 60 inches: the published formula gives no value here.* Needs a clinician\.$/m);
  assert.match(first, /^- body surface area, Mosteller: 2 implementations agree on all 4 cases\.$/m);
  const second = await save("r1", 1);
  assert.match(second, /^- New this run: 0\. Seen before: 2\.$/m);
  assert.equal(await save("r1", 1), second); // a repeat after a crash writes the same report
});

test("a run saved before the weight comparison existed still gets its report", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "old-run-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const config = { outputDir: dir, stateDir: join(dir, "state") };
  const publish = createTools(config).find((tool) => tool.name === "publish_local");
  const { weight, ...packet } = audit(0);
  assert.equal(weight.findings.length, 1);
  await publish.execute({ runId: "old", packet, digest: "FLAG UNITS TOTAL LOOP", review: "", verification: "" }, {});
  assert.match(readFileSync(join(dir, "old.md"), "utf8"), /^- New this run: 1\. Seen before: 0\.$/m);
});
