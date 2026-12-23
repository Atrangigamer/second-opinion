import assert from "node:assert/strict";
import { test } from "node:test";
import { readGate } from "../src/gate.js";

test("cloud gate follows an exact analysis ID and fails closed",async()=>{
  const local = {revision:"tested"};
  const analyses = [{key:"A+B",revision:"tested"}];
  const get = async path => {
    if (path.startsWith("project_analyses/")) return {analyses};
    assert.equal(path,"qualitygates/project_status?analysisId=A%2BB");
    return {projectStatus:{status:"OK",conditions:[{status:"OK"}]}};
  };
  assert.equal((await readGate(local,get)).status,"OK");
  assert.equal((await readGate({dirty:true},get)).status,"HOLD");
  assert.equal((await readGate({revision:"older"},get)).status,"HOLD");
  assert.equal((await readGate(local,async()=>({}))).status,"HOLD");
  for (const projectStatus of [{status:"OK",conditions:[]},{status:"ERROR"},{status:"OK",conditions:[{status:"ERROR"}]}]) {
    assert.equal((await readGate(local,async()=>({analyses,projectStatus}))).status,"HOLD");
  }
});
