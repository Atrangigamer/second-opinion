// Decides whether the daily run is due. Something else (Task Scheduler, cron) calls `tick`.
import { join } from "node:path";
import { readJson, writeJson } from "./files.js";
import { loadUnfinished } from "./progress.js";

const scheduleFile = (config) => join(config.stateDir, "schedule.json");

/** The latest daily run time at or before `now`, in local time. */
export function latestSlot(runAt, now) {
  const slot = new Date(now);
  slot.setHours(runAt.hour, runAt.minute, 0, 0);
  if (slot > now) slot.setDate(slot.getDate() - 1);
  return slot;
}

/** Runs the team if today's run is due or an earlier one is unfinished. Safe to call at any time. */
export async function tick(config, run, now = new Date()) {
  const slot = latestSlot(config.runAt, now).toISOString();
  const { lastSlot = "" } = readJson(scheduleFile(config), {});
  if (lastSlot >= slot && !loadUnfinished(config.stateDir)) return { status: "not due" };
  const result = await run();
  // A failed run is not counted, so the next tick continues it.
  if (result.status === "succeeded" || result.status === "idle") writeJson(scheduleFile(config), { lastSlot: slot });
  return result;
}
