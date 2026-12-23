import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { startFakeOllama } from "./fake-ollama.js";

for (const phase of ["Summarise","Check","Correct"]) {
  test("audit crash and resume during " + phase, { timeout: 30000 }, async t => {
    const dir = mkdtempSync(join(tmpdir(), "audit-"));
    const server = await startFakeOllama(step => step === phase ? "hang" : step + " response");
    const env = { ...process.env, TASK: "audit", AUDIT_SEED: "42", OLLAMA_BASE_URL: server.url,
      RUNS_DIR: join(dir,"runs"), STATE_DIR: join(dir,"state"), OUTPUT_DIR: join(dir,"output") };
    const launch = () => spawn(process.execPath, ["src/index.js","run"], { env, stdio: "ignore" });
    const child = launch();
    t.after(() => { child.kill(); server.close(); rmSync(dir,{recursive:true,force:true}); });
    const dead = once(child, "exit");
    while (!server.calls.some(c => c.step === phase)) {
      assert.equal(child.exitCode, null);
      await wait(20);
    }
    child.kill("SIGKILL");
    await dead;
    server.setReply(step => step + " response");
    env.AUDIT_SEED = "99";
    const [status] = await once(launch(),"exit");
    assert.equal(status,0);
    const files = readdirSync(env.OUTPUT_DIR);
    assert.equal(files.length,2);
    const packet = JSON.parse(readFileSync(join(env.OUTPUT_DIR, files.find(f => f.endsWith(".json")))));
    assert.equal(packet.seed,42);
    const logs = readdirSync(env.RUNS_DIR);
    assert.equal(logs.length,1);
    const log = readFileSync(join(env.RUNS_DIR,logs[0]),"utf8");
    assert.match(log,/RESUME/);
    assert.equal(log.match(/START +examine/g).length,1);
    assert.ok(server.calls.every(c => !c.tools?.length));
    assert.match(server.calls.at(-1).prompt,/Check response/);
    assert.match(server.calls.at(-1).prompt,/sharedFault/);
    for (const step of ["Summarise","Check","Correct"]) {
      assert.equal(server.calls.filter(c=>c.step===step).length,step===phase?2:1);
    }
  });
}
