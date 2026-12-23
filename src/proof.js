import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, isAbsolute } from "node:path";
import { readGate } from "./gate.js";

const run = promisify(execFile);
const checks = [
  "assert.equal(excluded[0], excluded[1]);",
  "assert.equal(excluded[1], excluded[2]);",
  "assert.equal(included[0] - excluded[0], -inputs.potassium);",
  "assert.equal(included[1] - excluded[1], inputs.potassium);"
];

export function validateDraft(text, rows) {
  const lines = text.replaceAll("```javascript","").replaceAll("```js","").replaceAll("```","")
    .split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if (lines.length !== checks.length || !checks.every(line => lines.includes(line))) return null;
  // Interpret only known assertions. Never execute the model's text.
  const predicates = [
    r => r.excluded[0] === r.excluded[1],
    r => r.excluded[1] === r.excluded[2],
    r => r.included[0] - r.excluded[0] === -r.inputs.potassium,
    r => r.included[1] - r.excluded[1] === r.inputs.potassium
  ];
  if (!rows.length || !rows.every(row=>predicates.every(check=>check(row)))) return null;
  return lines.map(line=>checks[checks.indexOf(line)]).join("\n");
}

export async function askTirion(rows, signal) {
  const cli = process.env.TIRION_BIN;
  if (!cli || !isAbsolute(cli)) throw new Error("Set absolute TIRION_BIN");
  const cwd = await mkdtemp(join(tmpdir(),"second-opinion-"));
  try {
    const prompt = [
      "Generate a JavaScript regression test body for the supplied synthetic comparison. No tools, no prose.",
      "Output each of the following permitted assert lines exactly once, ordering the comparisons to expose the difference first.",
      ...checks, "Evidence", JSON.stringify(rows)
    ].join("\n");
    const generate = async instruction => (await run(cli, ["--cd",cwd,"--access","manual","--prompt-permission-mode","fail-on-ask",
      "--timeout","43","--prompt",instruction], {cwd,signal,windowsHide:true,timeout:47000,maxBuffer:512000})).stdout;
    const stdout = await generate(prompt);
    if (!validateDraft(stdout, rows)) {
      return await generate(["Repair: return these four lines verbatim. No omissions. No tools.", ...checks].join("\n"));
    }
    return stdout;
  } finally {
    // No recursive cleanup if a client left files in its own folder.
    await rmdir(cwd).catch(error=>{ if (error.code !== "ENOTEMPTY") throw error; });
  }
}

export async function proof(packet, {gate = readGate, draft = askTirion, signal} = {}) {
  try {
    const before = await gate();
    if (before.status !== "OK") return "HOLD · " + before.reason;
    if (!packet.pinned.findings.length) return "No pinned dispute to reproduce.";
    const rows = packet.pinned.rows;
    const body = validateDraft(await draft(rows,signal),rows);
    if (!body) return "HOLD · Tirion candidate incomplete or inconsistent with evidence";
    const after = await gate();
    if (after.status !== "OK" || after.revision !== before.revision || after.analysis !== before.analysis) {
      return "HOLD · source or analysis changed during generation";
    }
    return ["SonarQube Cloud passed on base " + before.revision + " · analysis " + before.analysis,
      "Tirion regression draft · checked on " + rows.length + " rows · human review only",
      "```js", body, "```"].join("\n");
  } catch (error) {
    if (signal?.aborted) throw error;
    return "HOLD · unable to verify Git checkout, cloud gate or Tirion availability";
  }
}


