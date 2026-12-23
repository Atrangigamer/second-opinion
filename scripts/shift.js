import { fileURLToPath } from "node:url";
import { readConfig, loadEnvFile } from "../src/config.js";
import { shift } from "../src/shift.js";
const root = fileURLToPath(new URL("..", import.meta.url));
loadEnvFile(root);
const config = readConfig(root);
config.handoff = fileURLToPath(new URL("../HANDOFF.md", import.meta.url));
await shift(config, { hours: Number(process.argv[2] ?? 6.25), interval: Number(process.argv[3] ?? 5) });

