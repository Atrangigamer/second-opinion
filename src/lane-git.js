// Puts Tirion's module on its own branch, and moves main only to a commit that passed every check.
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { gitExecutable } from "./gate.js";

export const REPO = "Atrangigamer/second-opinion";
export const REQUIRED = ["SonarCloud Code Analysis", "check"];
const IDENTITY = ["-c", "user.name=second-opinion-crew", "-c", "user.email=second-opinion-crew@localhost"];
const hold = (reason) => { throw new Error(`HOLD · ${reason}`); };

export function openRepo(root) {
  const git = (...args) => execFileSync(gitExecutable, args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120_000, windowsHide: true }).trim();
  const lines = (...args) => git(...args).split(/\r?\n/).filter(Boolean);
  return {
    git,
    changed: () => [...lines("diff", "--name-only", "HEAD"), ...lines("ls-files", "--others", "--exclude-standard")],
    tip: (branch) => lines("for-each-ref", "--format=%(objectname)", `refs/heads/${branch}`)[0],
    remoteMain: () => { git("fetch", "--quiet", "origin", "main"); return git("rev-parse", "FETCH_HEAD"); }
  };
}

/** The lane starts only from a clean copy of the published main branch. */
export function baseCommit(repo) {
  if (repo.changed().length > 0) hold("the working folder has uncommitted files");
  const base = repo.remoteMain();
  if (repo.git("rev-parse", "HEAD") !== base) hold("this copy is not at the published main commit");
  return base;
}

/** The lines of a failed check that say what went wrong. */
export function failureLines({ stdout = "", stderr = "", message = "" }) {
  const lines = `${stdout}\n${stderr}`.split(/\r?\n/).filter((line) => /✖|not ok|\berror\b|Error:/i.test(line));
  return (lines.slice(0, 12).join("\n") || message).slice(0, 1200);
}

/** The same two commands as `npm run check`, started without a shell. */
export async function projectCheck(root, signal) {
  const run = promisify(execFile);
  const options = { cwd: root, signal, windowsHide: true, timeout: 900_000, maxBuffer: 10_000_000 };
  await run(process.execPath, [join("node_modules", "eslint", "bin", "eslint.js"), ".", "--max-warnings", "0"], options);
  await run(process.execPath, [join("scripts", "coverage.js")], options);
}

async function commitModule(repo, { root, base, branch, item, source, check, signal, say }) {
  const files = { module: `src/${item.file}`, test: `test/${item.id}.test.js`, waiting: `backlog/${item.id}.test.js` };
  const ours = Object.values(files);
  if (repo.changed().some((file) => !ours.includes(file))) hold("the working folder has unrelated changes");
  if (repo.tip(branch)) repo.git("checkout", "--quiet", branch);
  else repo.git("checkout", "--quiet", "-b", branch, base);
  mkdirSync(join(root, "src"), { recursive: true });
  mkdirSync(join(root, "test"), { recursive: true });
  writeFileSync(join(root, files.module), source);
  writeFileSync(join(root, files.test), item.test);
  rmSync(join(root, files.waiting), { force: true });
  try {
    await check(root, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    for (const file of [files.module, files.test]) rmSync(join(root, file), { force: true });
    repo.git("checkout", "--quiet", "HEAD", "--", files.waiting);
    say("CHECK", failureLines(error));
    hold("npm run check failed with Tirion's module in place");
  }
  repo.git("add", "--all", "--", ...ours);
  repo.git(...IDENTITY, "commit", "--quiet", "-m", `Add ${item.name}, written by Tirion`,
    "-m", `Tirion wrote src/${item.file}. Its text was not edited. The test was written in advance and was not written by Tirion.`);
}

/** Safe to repeat after a crash: a finished commit is pushed again, never made again. */
export async function landModule(repo, change) {
  const { base, branch } = change;
  const tip = repo.tip(branch);
  if (!tip || tip === base) await commitModule(repo, change);
  const commit = repo.tip(branch);
  repo.git("push", "--quiet", "origin", `${commit}:refs/heads/${branch}`);
  return commit;
}

export async function readChecks(commit) {
  const response = await fetch(`https://api.github.com/repos/${REPO}/commits/${commit}/check-runs?per_page=100`, { signal: AbortSignal.timeout(12_000), redirect: "error" });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return (await response.json()).check_runs;
}

/** "pass" needs every required check to exist, finish and succeed. */
export function verdict(runs) {
  const required = runs.filter(({ name }) => REQUIRED.includes(name));
  if (required.some(({ status, conclusion }) => status === "completed" && conclusion !== "success")) return "fail";
  const done = REQUIRED.every((name) => required.some((check) => check.name === name));
  return done && required.every(({ status }) => status === "completed") ? "pass" : "wait";
}

async function waitForChecks(commit, { checks, pause, polls, say, signal }) {
  for (let poll = 0; poll < polls; poll += 1) {
    signal?.throwIfAborted();
    let answer = "wait";
    try {
      answer = verdict(await checks(commit));
    } catch (error) {
      say("WAIT", `checks not readable yet: ${error.message}`);
    }
    if (answer !== "wait") return answer;
    await sleep(pause, undefined, { signal });
  }
  return "wait";
}

/** Moves main forward to the exact commit that passed. A plain push, so GitHub refuses anything but a fast-forward. */
export async function mergeWhenGreen(repo, { base, branch, commit, checks = readChecks, pause = 40_000, polls = 38, say, signal }) {
  say("OPEN PR", `https://github.com/${REPO}/compare/main...${branch}?expand=1`);
  const answer = await waitForChecks(commit, { checks, pause, polls, say, signal });
  if (answer === "fail") hold(`a required check failed on ${commit}; main was not changed`);
  if (answer === "wait") hold(`the checks on ${commit} did not finish in time; run again to keep waiting`);
  const main = repo.remoteMain();
  if (main !== commit) {
    if (main !== base) hold("main moved while the checks ran; main was not changed");
    repo.git("push", "--quiet", "origin", `${commit}:refs/heads/main`);
  }
  if (repo.remoteMain() !== commit) hold("GitHub did not move main to the checked commit");
  return `Merged ${commit} into main after ${REQUIRED.join(" and ")} passed on it`;
}

export function returnToMain(repo) {
  if (repo.changed().length > 0) return;
  repo.git("checkout", "--quiet", "main");
  repo.git("merge", "--quiet", "--ff-only", "FETCH_HEAD");
}

export const isOpen = (root, { file }) => !existsSync(join(root, "src", file));
