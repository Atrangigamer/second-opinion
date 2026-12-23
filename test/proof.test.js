import assert from "node:assert/strict";
import { test } from "node:test";
import { proof,validateDraft } from "../src/proof.js";
import { probe } from "../src/pinned.js";

const packet = { pinned:probe(2) };
const code = [
  "assert.equal(included[1] - excluded[1], inputs.potassium);",
  "assert.equal(excluded[0], excluded[1]);",
  "assert.equal(excluded[1], excluded[2]);",
  "assert.equal(included[0] - excluded[0], -inputs.potassium);"
].join("\n");
const clean = {status:"OK",revision:"head",analysis:"reviewed"};
test("no model code execution, no incomplete or contradictory candidates",()=>{
  assert.equal(validateDraft(code, packet.pinned.rows),code);
  assert.equal(validateDraft(code+"\nextra",packet.pinned.rows),null);
  assert.equal(validateDraft(code,[]),null);
  const rows = structuredClone(packet.pinned.rows);
  rows[0].included[0]++;
  assert.equal(validateDraft(code,rows),null);
});
test("gate checks surround Tirion and require the same revision and analysis",async()=>{
  const run = (gate,draft=()=>code) => proof(packet,{gate,draft});
  assert.match(await run(()=>clean),/Tirion regression draft/);
  let invoked=false;
  assert.match(await run(()=>({status:"HOLD",reason:"blocked"}),()=>{invoked=true;}),/blocked/);
  assert.equal(invoked,false);
  assert.match(await run(()=>clean,()=>""),/incomplete/);
  assert.match(await run(()=>{throw new Error("offline");}),/HOLD/);
  const sequence=[clean,{...clean,revision:"changed"}];
  assert.match(await run(()=>sequence.shift()),/changed/);
  assert.match(await proof({pinned:{findings:[]}},{gate:()=>clean}),/No pinned/);
});
