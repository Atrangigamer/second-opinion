import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gitExecutable } from "../src/gate.js";
import * as crew from "../src/lane.js";
import { REQUIRED } from "../src/lane-git.js";
import { readConfig } from "../src/config.js";
import { runTeam } from "../src/team.js";
import { startFakeOllama } from "./fake-ollama.js";

// These modules stand in for Tirion's replies. Git, the tests of the module and Omega are real.
const GOOD = ["Here it is:", "```js", "export function findingsLabel(count) {",
  "  if (!Number.isInteger(count) || count < 0) throw new RangeError('count must be a whole number, 0 or more');",
  "  if (count === 0) return 'No new findings';", "  if (count === 1) return '1 new finding';", "  return `${count} new findings`;", "}", "```", ""].join("\n");
const WRONG = "```js\nexport function findingsLabel(count) {\n  return `${count} new findings`;\n}\n```\n";
const ITEM_TEST = `import assert from "node:assert/strict";
import { findingsLabel } from "../src/findings-label.js";
import { test } from "node:test";
test("label", () => {
  assert.equal(findingsLabel(0), "No new findings");
  assert.equal(findingsLabel(2), "2 new findings");
});
`;
const green = REQUIRED.map((name) => ({ name, status: "completed", conclusion: "success" }));

async function setup(t, lane = {}) {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "lane-")));
  const model = await startFakeOllama(() => "findings-label");
  t.after(() => { model.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });
  const root = join(dir, "copy");
  const origin = join(dir, "origin.git");
  const git = (...args) => execFileSync(gitExecutable, ["-c", "user.name=t", "-c", "user.email=t@localhost", ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  mkdirSync(join(root, "src"), { recursive: true });
  mkdirSync(join(root, "backlog"));
  writeFileSync(join(root, "backlog", "findings-label.json"), JSON.stringify({ id: "findings-label", file: "findings-label.js", name: "findingsLabel", spec: "Say how many." }));
  writeFileSync(join(root, "backlog", "findings-label.test.js"), ITEM_TEST);
  git("init", "--quiet", "--initial-branch=main");
  git("init", "--quiet", "--bare", "--initial-branch=main", origin);
  git("config", "core.autocrlf", "false"); // Windows Git would otherwise rewrite line endings
  git("remote", "add", "origin", origin);
  git("add", "--all");
  git("commit", "--quiet", "-m", "start");
  git("push", "--quiet", "origin", "main");
  const at = (name) => join(dir, name);
  const prompts = [];
  const config = { ...readConfig(root, { OLLAMA_BASE_URL: model.url, STATE_DIR: at("state"), RUNS_DIR: at("runs"), OUTPUT_DIR: at("output") }), root, crew,
    lane: { gate: async () => ({ status: "OK", analysis: "A" }), ask: async (prompt) => { prompts.push(prompt); return GOOD; },
      check: async () => {}, checks: async () => green, pause: 1, polls: 3, ...lane } };
  const remote = (branch) => git("ls-remote", origin, `refs/heads/${branch}`).split("\t")[0];
  const log = () => readdirSync(at("runs")).filter((name) => name.endsWith(".log")).map((name) => readFileSync(at(join("runs", name)), "utf8")).join("");
  const start = git("rev-parse", "HEAD");
  return { git, config, prompts, remote, log, start, root, at, run: () => runTeam(config, { echo: () => {} }) };
}
const branches = ({ git }) => git("ls-remote", "origin", "refs/heads/tirion/*").split("\n").filter(Boolean);

test("Tirion's module reaches main unedited after every check passes", async (t) => {
  const lane = await setup(t);
  assert.equal((await lane.run()).status, "succeeded", lane.log());
  const main = lane.remote("main");
  assert.equal(lane.git("rev-parse", `${main}^`), lane.start);
  assert.equal(readFileSync(join(lane.root, "src", "findings-label.js"), "utf8"), GOOD.split("\n").slice(2, -2).join("\n") + "\n");
  assert.ok(existsSync(join(lane.root, "test", "findings-label.test.js")));
  assert.ok(!existsSync(join(lane.root, "backlog", "findings-label.test.js")));
  assert.match(lane.git("log", "-1", "--format=%B", main), /Tirion wrote src\/findings-label\.js\. Its text was not edited/);
  assert.match(lane.log(), new RegExp(`DONE +Merged ${main} into main`));
  assert.equal((await lane.run()).status, "idle");
});

test("a rejected module goes back to Tirion with the reason", async (t) => {
  const replies = [WRONG, GOOD];
  const prompts = [];
  const lane = await setup(t, { ask: async (prompt) => { prompts.push(prompt); return replies.shift(); } });
  assert.equal((await lane.run()).status, "succeeded", lane.log());
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /was rejected:[\s\S]*The test failed\.[\s\S]*No new findings/);
  assert.match(lane.log(), /attempt 1: rejected[\s\S]*attempt 2: module accepted/);
});

test("a failed or missing SonarQube check leaves main alone", async (t) => {
  const failed = [{ ...green[0], conclusion: "failure" }, green[1]];
  for (const [answer, reason] of [[failed, /a required check failed/], [[green[1]], /did not finish in time/]]) {
    const lane = await setup(t, { checks: async () => answer });
    assert.equal((await lane.run()).status, "failed");
    assert.match(lane.log(), reason);
    assert.equal(lane.remote("main"), lane.start);
  }
});

test("a base that SonarQube did not pass starts nothing", async (t) => {
  const lane = await setup(t, { gate: async () => ({ status: "HOLD", reason: "gate failed or incomplete" }) });
  assert.equal((await lane.run()).status, "failed");
  assert.equal(lane.prompts.length, 0);
  lane.config.lane.gate = async () => { throw new Error("offline"); };
  Object.assign(lane.config.lane, { gatePause: 1, gatePolls: 2 });
  assert.equal((await lane.run()).status, "failed");
  assert.match(lane.log(), /no analysis of this commit/);
});

test("main is left alone when someone else moved it", async (t) => {
  const lane = await setup(t, { checks: async () => {
    const tree = lane.git("rev-parse", `${lane.start}^{tree}`);
    lane.git("push", "--quiet", "origin", `${lane.git("commit-tree", tree, "-p", lane.start, "-m", "other")}:refs/heads/main`);
    return green;
  } });
  assert.equal((await lane.run()).status, "failed");
  assert.match(lane.log(), /main moved while the checks ran/);
  assert.equal(lane.git("log", "-1", "--format=%s", lane.remote("main")), "other");
});

test("dangerous modules are refused before they run", async (t) => {
  const body = (line) => `export function findingsLabel(count) {\n  ${line}\n}`;
  const bad = ["import fs from 'node:fs';\n" + body("return fs;"), body("return process.env;"), body("return import('node:fs');"),
    body("return findingsLabel.constructor('return 1')();"), body("return count['constr' + 'uctor'];"), body("const { constructor: make } = count;\n  return make;"),
    "/* eslint-disable */\n" + body("return 1;"), body("return 1;") + "\nexport const more = 1;", body("return 1;") + "\nfindingsLabel(1);", body("return fetch('x');"), body("return eval('1');"), body("return globalThis;"), body("return Function('return 1')();"), "", "x".repeat(4000)];
  const total = bad.length;
  for (let from = 0; from < total; from += 3) {
    const replies = bad.slice(from, from + 3);
    const lane = await setup(t, { ask: async () => replies.shift() });
    assert.equal((await lane.run()).status, "failed");
    assert.match(lane.log(), /HOLD · Tirion had 3 attempts and none passed/);
    assert.doesNotMatch(lane.log(), /The test failed|module accepted/);
    assert.equal(branches(lane).length, 0);
  }
});

test("a module that breaks the project is not committed", async (t) => {
  const lane = await setup(t, { check: async () => { throw Object.assign(new Error("tests failed"), { stdout: "ok 1\n✖ a broken test\n" }); } });
  assert.equal((await lane.run()).status, "failed");
  assert.match(lane.log(), /npm run check failed/);
  assert.match(lane.log(), /CHECK +✖ a broken test/);
  assert.equal(branches(lane).length, 0);
  assert.equal(lane.git("status", "--porcelain"), "");
  lane.config.lane.check = async () => {};
  assert.equal((await lane.run()).status, "succeeded", lane.log());
});

test("continuing after the push makes no second commit, branch or Tirion call", async (t) => {
  const lane = await setup(t, { checks: async () => { throw new Error("offline"); } });
  assert.equal((await lane.run()).status, "failed");
  const before = branches(lane);
  assert.equal(before.length, 1);
  lane.config.lane.checks = async () => green;
  assert.equal((await lane.run()).status, "succeeded", lane.log());
  assert.deepEqual(branches(lane), before);
  assert.equal(lane.prompts.length, 1);
  assert.equal(lane.remote("main"), before[0].split("\t")[0]);
});

test("a copy with local changes or an old commit starts nothing", async (t) => {
  const lane = await setup(t);
  writeFileSync(join(lane.root, "stray.txt"), "x");
  assert.equal((await lane.run()).status, "failed");
  assert.match(lane.log(), /uncommitted files/);
  rmSync(join(lane.root, "stray.txt"));
  lane.git("commit", "--quiet", "--allow-empty", "-m", "local");
  assert.equal((await lane.run()).status, "failed");
  assert.match(lane.log(), /not at the published main commit/);
});

test("every waiting item has a specification and a test for the same function", () => {
  for (const name of readdirSync("backlog").filter((file) => file.endsWith(".json"))) {
    const item = JSON.parse(readFileSync(join("backlog", name), "utf8"));
    assert.equal(name, `${item.id}.json`);
    assert.match(item.file, /^[a-z-]+\.js$/);
    const landed = existsSync(join("src", item.file));
    const waiting = readFileSync(join(landed ? "test" : "backlog", `${item.id}.test.js`), "utf8");
    assert.ok(waiting.includes(`import { ${item.name} } from "../src/${item.file}"`));
  }
});
