import { recoverRound } from "./recover.js";
import { recordShift } from "./handoff.js";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { readJson, writeJson } from "./files.js";
import { createRunLog } from "./run-log.js";
import { takeLock } from "./progress.js";
import { runTeam } from "./team.js";

function startShift(hours, interval, now) {
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) throw new RangeError("Choose a duration up to 24 hours");
  if (!Number.isFinite(interval) || interval < 1 || interval > 60) throw new RangeError("Choose 1 to 60 minutes");
  return { id: "shift-" + new Date(now).toISOString().replaceAll(/[:.]/g, "-"), end: now + hours * 3600000,
    gap: interval * 60000, next: now, round: 0, done: false };
}

async function runRound(config, s, folder, work, log, timing) {
  const id = s.id + "-r" + s.round;
  const dest = join(config.outputDir, id + ".md");
  log.write("ROUND", id);
  if (!existsSync(dest)) {
    const run = () => work({ ...config, audit: true, runId: id, seed: s.round, stateDir: join(folder, id), findingsFile: join(folder, "findings.json") });
    const result = await recoverRound({run, log, deadline:s.end, ...timing});
    if (result.status !== "succeeded") throw new Error("Shift interrupted. Resume with npm run shift");
  } else log.write("RECOVER", "report already committed");
}

export async function shift(config, { hours, interval, now = Date.now, pause = sleep, work = runTeam }) {
  const folder = join(config.stateDir, "overnight");
  const release = takeLock(folder);
  if (!release) throw new Error("Shift already running");
  try {
    const file = join(folder, "shift.json");
    let s = readJson(file);
    const resume = s && !s.done;
    if (!resume) s = startShift(hours, interval, now());
    writeJson(file, s);
    const log = createRunLog(config.runsDir, s.id);
    log.write(resume ? "RESUME" : "BEGIN", "end " + new Date(s.end).toISOString());
    recordShift(config.handoff, s, resume ? "RESUME" : "BEGIN");
    while (now() < s.end) {
      if (now() < s.next) {
        await pause(Math.min(s.next, s.end) - now());
        continue;
      }
      await runRound(config, s, folder, work, log, {now, pause});
      s.round++;
      s.next = now() + s.gap;
      writeJson(file, s);
      recordShift(config.handoff, s, "SAVED");
      log.write("SAVED", "reports " + s.round + ", next eligible " + new Date(s.next).toISOString());
    }
    s.done = true;
    writeJson(file, s);
    recordShift(config.handoff, s, "END");
    log.write("END", "reports " + s.round);
    return s;
  } catch (error) {
    const saved = readJson(join(folder, "shift.json"));
    if (saved && !saved.done) recordShift(config.handoff, saved, "STOPPED");
    throw error;
  } finally {
    release();
  }
}



