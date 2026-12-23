import { test } from "node:test";
import assert from "node:assert/strict";
import { recoverRound } from "../src/recover.js";
test("bounded recovery never extends the deadline or retries busy locks", async()=>{
  async function simulate(sequence, deadline=120000, lag=0) {
    let time=0, calls=0;
    const waits=[];
    const result=await recoverRound({run:()=>({status:sequence[calls++] ?? "failed"}),deadline,
      now:()=>time,pause:delay=>{time+=delay+lag; waits.push(delay);},log:{write:label=>assert.equal(label,"RETRY")}});
    return [result.status,calls,waits];
  }
  assert.deepEqual(await simulate(["failed","succeeded"]),["succeeded",2,[15000]]);
  assert.deepEqual(await simulate(["busy"]),["busy",1,[]]);
  assert.deepEqual(await simulate([]),["failed",4,[15000,30000,60000]]);
  assert.deepEqual(await simulate([],15000),["failed",1,[]]);
  assert.deepEqual(await simulate([],20000,6000),["failed",1,[15000]]);
});
