// Runs the tests, prints the results and writes coverage/lcov.info, which SonarQube reads.
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("coverage", { recursive: true });
const run = spawnSync(
  process.execPath,
  [
    "--test",
    "--experimental-test-coverage",
    "--test-coverage-include=src/**",
    "--test-reporter=spec",
    "--test-reporter-destination=stdout",
    "--test-reporter=lcov",
    "--test-reporter-destination=coverage/lcov.info",
    "test/*.test.js", "acceptance/*.test.js"
  ],
  { stdio: "inherit" }
);
process.exitCode = run.status ?? 1;

