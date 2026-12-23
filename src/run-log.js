// One log file per run in runs/. A resumed run keeps writing to the file it started.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const oneLine = (value) => String(value).replaceAll(/\s+/g, " ").trim();

export function createRunLog(runsDir, runId, { echo = console.log } = {}) {
  mkdirSync(runsDir, { recursive: true });
  const file = join(runsDir, `${runId}.log`);
  const write = (label, detail = "") => {
    const line = `${new Date().toISOString()} ${label.padEnd(10)} ${oneLine(detail)}`.trimEnd();
    appendFileSync(file, `${line}\n`);
    echo(line);
  };
  return { file, write };
}

function describeCheckpoint({ checkpoint }) {
  if (checkpoint.phase === "failed") return ["SAVED", "the failed step will run again"];
  return ["SAVED", checkpoint.nextNodeIds.length > 0 ? `next: ${checkpoint.nextNodeIds.join(", ")}` : "all steps done"];
}

const DESCRIBE = {
  "workflow.step.started": (event) => ["START", event.nodeId],
  "workflow.step.finished": (event) => ["FINISH", `${event.nodeId} (${Date.parse(event.step.endedAt) - Date.parse(event.step.startedAt)} ms)`],
  "workflow.step.retrying": (event) => ["RETRY", `${event.nodeId} after attempt ${event.attempt}: ${event.error}`],
  "workflow.step.failed": (event) => ["FAIL", `${event.nodeId}: ${event.error}`],
  "workflow.checkpointed": describeCheckpoint
};

/** Logs a workflow event. Step contents are left out, so notes never end up in the logs. */
export function logEvent(log, event) {
  const describe = DESCRIBE[event.kind];
  if (describe) log.write(...describe(event));
}
