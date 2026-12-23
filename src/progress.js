// Saved progress: the last checkpoint, and a lock that stops two processes sharing it.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readJson, writeFileAtomic } from "./files.js";


const checkpointFile = (stateDir) => join(stateDir, "checkpoint.json");

export const saveCheckpoint = (stateDir, checkpoint) => writeFileAtomic(checkpointFile(stateDir), JSON.stringify(checkpoint));
export const clearCheckpoint = (stateDir) => rmSync(checkpointFile(stateDir), { force: true });

/** Returns the checkpoint of an unfinished run, or undefined when there is nothing to resume. */
export function loadUnfinished(stateDir) {
  const checkpoint = readJson(checkpointFile(stateDir));
  if (checkpoint === undefined) return undefined;
  // Killed after the last step but before the file was cleared: that run is already done.
  const done = checkpoint.phase !== "failed" && checkpoint.nextNodeIds.length === 0;
  return done ? undefined : checkpoint;
}

function isRunning(pid) {
  try {
    process.kill(pid, 0); // signal 0 only asks whether the process exists
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function isStale(file) {
  try {
    const pid = Number(readFileSync(file, "utf8"));
    // A long-running shift must never lose its lock just because time passed.
    return (pid > 0 && !isRunning(pid));
  } catch (error) {
    if (error.code === "ENOENT") return true;
    throw error;
  }
}

/** Takes the lock and returns a function that releases it, or undefined if another run holds it. */
export function takeLock(stateDir) {
  mkdirSync(stateDir, { recursive: true });
  const file = join(stateDir, "run.lock");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      writeFileSync(file, String(process.pid), { flag: "wx" });
      return () => rmSync(file, { force: true });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (!isStale(file)) return undefined;
      rmSync(file, { force: true });
    }
  }
  return undefined;
}

