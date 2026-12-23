import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, existsSync, copyFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("render an existing report and reject paths outside the report list", t => {
  const dir = mkdtempSync(join(tmpdir(),"report-"));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const id = "2026-12-23T15-34-14-114Z";
  for (const ext of [".json",".log",".md"]) copyFileSync(join("evidence",id+ext),join(dir,id+ext));
  const render = file => spawnSync(process.execPath, ["scripts/report.js",file],{
    env:{...process.env,OUTPUT_DIR:dir,RUNS_DIR:dir},encoding:"utf8"
  });
  const result = render(id+".json");
  assert.equal(result.status,0,result.stderr);
  assert.match(readFileSync(join(dir,id+".html"),"utf8"),/Regression queue/);
  for (const name of ["../other.json","missing.json","folder/sample.json"]) {
    const rejected = render(name);
    assert.notEqual(rejected.status,0);
    assert.match(rejected.stderr,/Choose an existing report filename/);
  }
  assert.equal(existsSync(join(dir,"missing.html")),false);
});
