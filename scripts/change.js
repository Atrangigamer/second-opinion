// Runs one change through the lane, or continues the unfinished one. --fresh forgets unfinished progress.
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile, readConfig } from "../src/config.js";
import * as lane from "../src/lane.js";
import { runTeam } from "../src/team.js";

const root = fileURLToPath(new URL("..", import.meta.url));
loadEnvFile(root);
const base = readConfig(root);
const config = { ...base, root, crew: lane, stateDir: join(base.stateDir, "lane") };
const result = await runTeam(config, { fresh: process.argv.includes("--fresh") });
if (result.status !== "succeeded" && result.status !== "idle") process.exitCode = 1;
