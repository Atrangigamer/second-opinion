import { fileURLToPath } from "node:url";
import { loadEnvFile, readConfig } from "./config.js";
import { tick } from "./schedule.js";
import { runTeam } from "./team.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const USAGE = "Usage: node src/index.js run [--fresh] | tick | verified";

async function main([command, ...flags]) {
  const validFlags = flags.length === 0 || (command === "run" && flags.join(" ") === "--fresh");
  if (!["run", "tick", "verified"].includes(command) || !validFlags) throw new Error(USAGE);
  loadEnvFile(ROOT);
  const config = readConfig(ROOT);
  config.verified = command === "verified";
  config.audit = config.verified || process.env.TASK !== "notes";
  config.seed = Number(process.env.AUDIT_SEED ?? 0);
  const run = () => runTeam(config, { fresh: flags.includes("--fresh") });
  const result = command === "tick" ? await tick(config, run) : await run();
  if (result.status === "busy") console.log("Another run is in progress; nothing started.");
  if (result.status === "not due") console.log("Not due yet; nothing started.");
  if (result.status === "failed") process.exitCode = 1;
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}


