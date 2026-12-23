import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readConfig } from "../src/config.js";
import { shift } from "../src/shift.js";
test("shift preserves deadline and recovers committed reports across a crash", async t => {
  const root = mkdtempSync(join(tmpdir(),"shift-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const cfg = readConfig(root,{});
  cfg.handoff = join(root,"HANDOFF.md");
  mkdirSync(cfg.outputDir);
  let time = Date.now();
  const deadline = time + 180000;
  const rounds = [];
  const ledgers = new Set();
  const options = { hours:0.05, interval:1, now:()=>time, pause:ms=>{time+=ms;},
    work: c => {
      rounds.push(c.seed);
      ledgers.add(c.findingsFile);
      writeFileSync(join(cfg.outputDir,c.runId+".md"),"test");
      if (c.seed === 0) throw new Error("interrupted");
      return {status:"succeeded"};
    } };
  await assert.rejects(shift(cfg,{...options,hours:-1}),RangeError);
  await assert.rejects(shift(cfg,options),/interrupted/);
  const result = await shift(cfg,{...options,hours:10});
  const history = readFileSync(cfg.handoff, "utf8");
  assert.deepEqual(history.match(/BEGIN|STOPPED|RESUME|SAVED|END/g), ["BEGIN","STOPPED","RESUME","SAVED","SAVED","SAVED","END"]);
  assert.equal(result.end,deadline);
  assert.deepEqual(rounds,[0,1,2]);
  assert.deepEqual([...ledgers],[join(cfg.stateDir,"overnight","findings.json")]);
});

