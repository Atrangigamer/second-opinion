import { existsSync } from "node:fs";
import { resolve } from "node:path";

function positiveInteger(env, name, fallback) {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a whole number above 0, but is "${raw}".`);
  return value;
}

function timeOfDay(raw) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(raw);
  if (!match) throw new Error(`RUN_AT must be a 24-hour time such as 02:00, but is "${raw}".`);
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

/** Loads .env from the project folder, if there is one. Variables already set in the shell win. */
export function loadEnvFile(root) {
  const file = resolve(root, ".env");
  if (existsSync(file)) process.loadEnvFile(file);
}

export function readConfig(root, env = process.env) {
  const folder = (name, fallback) => resolve(root, env[name]?.trim() || fallback);
  return {
    ollamaUrl: env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434",
    ollamaModel: env.OLLAMA_MODEL?.trim() || "qwen2.5-coder:7b",
    ollamaContext: positiveInteger(env, "OLLAMA_NUM_CTX", 8192),
    maxBatchChars: positiveInteger(env, "MAX_BATCH_CHARS", 12_000),
    runAt: timeOfDay(env.RUN_AT?.trim() || "02:00"),
    inboxDir: folder("INBOX_DIR", "inbox"),
    outputDir: folder("OUTPUT_DIR", "output"),
    stateDir: folder("STATE_DIR", "state"),
    runsDir: folder("RUNS_DIR", "runs")
  };
}

