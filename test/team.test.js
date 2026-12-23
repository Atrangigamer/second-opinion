import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { readConfig } from "../src/config.js";
import { takeLock } from "../src/progress.js";
import { latestSlot, tick } from "../src/schedule.js";
import { runTeam } from "../src/team.js";
import { startFakeOllama } from "./fake-ollama.js";

const CLI = fileURLToPath(new URL("../src/index.js", import.meta.url));
const quiet = { echo: () => {} };

async function setup(t, { reply, notes = { "a.md": "Call Asha on 5 January about {{input.runId}}." }, env = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), "omega-team-"));
  const ollama = await startFakeOllama(reply);
  t.after(() => { ollama.close(); rmSync(root, { recursive: true, force: true }); });
  mkdirSync(join(root, "inbox"));
  for (const [name, text] of Object.entries(notes)) writeFileSync(join(root, "inbox", name), text);
  const settings = {
    TASK: "notes", OLLAMA_BASE_URL: ollama.url,
    INBOX_DIR: join(root, "inbox"), OUTPUT_DIR: join(root, "output"), STATE_DIR: join(root, "state"), RUNS_DIR: join(root, "runs"),
    ...env
  };
  return { root, ollama, settings, config: readConfig(root, settings) };
}
const steps = (ollama) => ollama.calls.map((call) => call.step);
const onlyFile = (dir) => {
  const names = readdirSync(dir);
  assert.equal(names.length, 1);
  return readFileSync(join(dir, names[0]), "utf8");
};
const cli = (args, settings) => spawn(process.execPath, [CLI, ...args], { env: { ...process.env, ...settings }, stdio: "ignore" });

test("both agents do the chore, and done notes are not repeated", async (t) => {
  const { root, ollama, config } = await setup(t);
  assert.equal((await runTeam(config, quiet)).status, "succeeded");
  assert.deepEqual(steps(ollama), ["Summarise", "Check", "Correct"]);
  assert.match(ollama.calls[0].prompt, /Asha on 5 January about \{\{input\.runId\}\}/); // notes are not templates
  assert.match(ollama.calls[1].prompt, /Summarise reply/);
  assert.match(ollama.calls[2].prompt, /Check reply/);
  assert.ok(ollama.calls.every((call) => !call.tools?.length && call.options.num_ctx === 8192));
  assert.match(onlyFile(join(root, "output")), /Correct reply[\s\S]*- a\.md/);

  const log = onlyFile(join(root, "runs"));
  for (const step of ["input", "read", "draft", "review", "revise", "save", "final"]) {
    assert.match(log, new RegExp(String.raw`^\d{4}-\d\d-\d\dT[\d:.]+Z START +${step}$`, "m"));
    assert.match(log, new RegExp(String.raw`Z FINISH +${step} \(\d+ ms\)$`, "m"));
  }
  assert.doesNotMatch(log, /Asha/);

  assert.equal((await runTeam(config, quiet)).status, "idle");
  writeFileSync(join(root, "inbox", "a.md"), "Changed");
  assert.equal((await runTeam(config, quiet)).status, "succeeded");
});

test("a killed process continues from its last saved step", { timeout: 60_000 }, async (t) => {
  const { root, ollama, settings } = await setup(t, { reply: (step) => (step === "Check" ? "hang" : `${step} reply`) });
  const first = cli(["run"], settings);
  const exited = once(first, "exit");
  while (!steps(ollama).includes("Check")) {
    assert.equal(first.exitCode, null, "the first process ended before the review");
    await sleep(25);
  }
  first.kill("SIGKILL");
  await exited;
  assert.equal(existsSync(join(root, "output")), false);

  ollama.setReply((step) => `${step} reply`);
  const [code] = await once(cli(["run"], settings), "exit");
  assert.equal(code, 0);
  assert.deepEqual(steps(ollama), ["Summarise", "Check", "Check", "Correct"]); // the draft was not redone
  assert.match(onlyFile(join(root, "output")), /Correct reply/);
  const log = onlyFile(join(root, "runs")); // both processes share one log
  assert.match(log, /RESUME +finished before: input, read, draft/);
  assert.equal(log.match(/START +draft/g).length, 1);
  assert.equal(existsSync(join(root, "state", "checkpoint.json")), false);
});

test("failures and blank replies are retried, and a failed run can be continued", { timeout: 60_000 }, async (t) => {
  const { root, ollama, config } = await setup(t, { reply: (step, call) => ({ 1: 503, 2: " " })[call] ?? (step === "Check" ? 503 : `${step} reply`) });
  assert.equal((await runTeam(config, quiet)).status, "failed");
  const log = onlyFile(join(root, "runs"));
  assert.match(log, /RETRY +draft after attempt 2: .*empty reply/);
  assert.match(log, /FAIL +review/);
  assert.match(log, /SAVED +the failed step will run again/);
  const before = ollama.calls.length;
  ollama.setReply((step) => `${step} reply`);
  assert.equal((await runTeam(config, quiet)).status, "succeeded");
  assert.deepEqual(steps(ollama).slice(before), ["Check", "Correct"]);
});

test("a full batch leaves the other notes for the next run, and long notes are marked", async (t) => {
  const { root, config } = await setup(t, { notes: { "a.md": "x".repeat(30), "b.txt": "y", "skip.pdf": "z" }, env: { MAX_BATCH_CHARS: "20" } });
  await runTeam(config, quiet);
  assert.match(onlyFile(join(root, "output")), /- a\.md \(too long/);
  await runTeam(config, quiet);
  assert.equal(readdirSync(join(root, "output")).length, 2);
  assert.equal((await runTeam(config, quiet)).status, "idle");
});

test("--fresh drops a saved run", { timeout: 60_000 }, async (t) => {
  const { ollama, config } = await setup(t, { reply: (step) => (step === "Check" ? 503 : "text") });
  await runTeam(config, quiet);
  ollama.setReply(() => "text");
  const before = ollama.calls.length;
  await runTeam(config, { ...quiet, fresh: true });
  assert.deepEqual(steps(ollama).slice(before), ["Summarise", "Check", "Correct"]);
});

test("only one run at a time, and a dead process does not hold the lock", async (t) => {
  const { config } = await setup(t);
  const release = takeLock(config.stateDir);
  assert.equal((await runTeam(config, quiet)).status, "busy");
  release();
  const gone = cli(["nonsense"], {});
  const [code] = await once(gone, "exit");
  assert.equal(code, 1);
  writeFileSync(join(config.stateDir, "run.lock"), String(gone.pid));
  assert.equal((await runTeam(config, quiet)).status, "succeeded");
});

test("tick runs once a day and does not count a failed run", async (t) => {
  const { config } = await setup(t);
  const outcomes = ["failed", "succeeded", "succeeded"];
  let runs = 0;
  const run = async () => ({ status: outcomes[runs++] });
  const at = (day, hour) => tick(config, run, new Date(2026, 11, day, hour));
  await at(22, 3);
  await at(22, 4);
  assert.equal((await at(22, 23)).status, "not due");
  assert.equal((await at(23, 1)).status, "not due");
  assert.equal((await at(23, 2)).status, "succeeded");
  assert.equal(runs, 3);
  assert.equal(latestSlot({ hour: 2, minute: 0 }, new Date(2026, 0, 1, 1)).getDate(), 31);
});

test("bad settings are refused with a clear message", () => {
  assert.throws(() => readConfig(".", { RUN_AT: "25:00" }), /RUN_AT/);
  assert.throws(() => readConfig(".", { OLLAMA_NUM_CTX: "lots" }), /OLLAMA_NUM_CTX/);
});

test("damaged saved progress stops the run instead of being ignored", async (t) => {
  const { config } = await setup(t);
  takeLock(config.stateDir)();
  writeFileSync(join(config.stateDir, "checkpoint.json"), "{");
  await assert.rejects(runTeam(config, quiet), /checkpoint\.json is not valid JSON/);
  assert.equal((await runTeam(config, { ...quiet, fresh: true })).status, "succeeded");
});

