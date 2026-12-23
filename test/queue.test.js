import assert from "node:assert/strict";
import { test } from "node:test";
import { validateQueue } from "../src/review.js";
import { audit } from "../src/audit.js";
test("the model can prioritize, never add or suppress evidence",()=>{
  const packet=audit();
  const good=validateQueue(packet,"LOOP FLAG TOTAL UNITS");
  assert.match(good.tasks[0],/^LOOP/);
  for(const input of ["", "FLAG", "FLAG FLAG TOTAL LOOP","FLAG LOOP TOTAL UNITS invent","<script>"]) {
    const result=validateQueue(packet,input);
    assert.match(result.status,/refused/);
    assert.deepEqual(result.tasks.sort(),good.tasks.toSorted());
  }
});
