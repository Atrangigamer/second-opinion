// An actual Ollama run. Refuse to disturb the default workflow's state.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const env = { ...process.env, TASK:"audit", AUDIT_SEED:"0", STATE_DIR:join("state","recovery-"+Date.now()), OUTPUT_DIR:"output", RUNS_DIR:"runs" };
function launch() {
  return spawn(process.execPath,["src/index.js","run"],{env,stdio:["ignore","pipe","inherit"]});
}
const first = launch();
let buffer = "", stopped = false;
first.stdout.on("data",chunk=>{
  process.stdout.write(chunk);
  buffer += chunk.toString();
  if (!stopped && /START +review/.test(buffer)) {
    stopped = first.kill("SIGKILL");
  }
});
await once(first,"exit");
assert.ok(stopped,"Did not reach review");
const checkpoint = JSON.parse(readFileSync(join(env.STATE_DIR,"checkpoint.json")));
const id = checkpoint.state.input.runId;
assert.ok(checkpoint.completedNodeIds.includes("draft"));
console.log("Restarting from the saved checkpoint");
const next = launch();
next.stdout.pipe(process.stdout);
const [status] = await once(next,"exit");
assert.equal(status,0);
const log = readFileSync(join("runs",id+".log"),"utf8");
assert.equal(log.match(/START +draft/g).length,1);
assert.equal(log.match(/START +review/g).length,2);
assert.match(log,/RESUME/);
console.log("Verified recovery",id);
