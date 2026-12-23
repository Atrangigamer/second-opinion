import { readJson, writeJson } from "./files.js";
import { fingerprint } from "./fingerprint.js";
export function recordFindings(file, findings, runId) {
  const seen = new Map(Object.entries(readJson(file, {})));
  const out = { fresh: [], known: [] };
  for (const [key, finding] of new Map(findings.map((f) => [fingerprint(f), f]))) {
    const old = seen.get(key) ?? { firstRun: runId, lastRun: null, runs: 0 };
    const entry = old.lastRun === runId ? old : { ...old, lastRun: runId, runs: old.runs + 1 };
    seen.set(key, entry);
    out[entry.firstRun === runId ? "fresh" : "known"].push({ finding, runs: entry.runs, firstRun: entry.firstRun });
  }
  if (findings.length) writeJson(file, Object.fromEntries(seen));
  return out;
}
