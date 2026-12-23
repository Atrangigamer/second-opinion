import { AgentWorkflowRunner, OmegaRuntime, ProviderRegistry, ToolRegistry } from "@future-agi/omega-core";
import * as notes from "./chore.js";
import * as auditCrew from "./crew.js";
import { createModel } from "./model.js";
import { clearCheckpoint, loadUnfinished, saveCheckpoint, takeLock } from "./progress.js";
import { createRunLog, logEvent } from "./run-log.js";

const crewOf = (config) => config.crew ?? (config.audit ? auditCrew : notes);
const newRunId = () => new Date().toISOString().replaceAll(/[:.]/g, "-"); // no colons: Windows file names

function createRunner(config, model, log) {
  const {createTools, createAgents} = crewOf(config);
  const tools = new ToolRegistry();
  for (const definition of createTools(config, log)) tools.register(definition);
  const runtime = new OmegaRuntime({ tools, providers: new ProviderRegistry().register(model) });
  return new AgentWorkflowRunner({
    runtime,
    agents: createAgents(model.id),
    // The runner waits for this, so progress is on disk before the next step starts.
    onEvent: (event) => {
      if (event.kind === "workflow.checkpointed") saveCheckpoint(config.stateDir, event.checkpoint);
      logEvent(log, event);
    }
  });
}

const workFor = (config) => (config.audit ? ["fixture audit"] : crewOf(config).findWork(config));

async function runLocked(config, { fresh, echo }) {
  if (fresh) clearCheckpoint(config.stateDir);
  const checkpoint = loadUnfinished(config.stateDir);
  const input = checkpoint?.state.input ?? { runId: config.runId ?? newRunId(), work: workFor(config), seed: config.seed ?? 0 };
  const log = createRunLog(config.runsDir, input.runId, { echo });
  if (input.work.length === 0) {
    log.write("IDLE", "nothing new to do");
    return { status: "idle", logFile: log.file };
  }

  const model = createModel(config);
  const runner = createRunner(config, model, log);
  const workflow = crewOf(config).createWorkflow(model.id, config.verified);
  log.write(checkpoint ? "RESUME" : "RUN", checkpoint ? `finished before: ${checkpoint.completedNodeIds.join(", ")}` : `${input.work.length} work item(s)`);
  const result = checkpoint ? await runner.resume(workflow, { input }, { checkpoint }) : await runner.run(workflow, { input });

  if (result.status !== "succeeded") {
    log.write("STOPPED", "progress is saved; run again to continue");
    return { status: "failed", logFile: log.file };
  }
  clearCheckpoint(config.stateDir);
  log.write("DONE", result.output);
  return { status: "succeeded", output: result.output, logFile: log.file };
}

/** Runs the chore once, or continues the unfinished run if there is one. */
export async function runTeam(config, { fresh = false, echo = console.log } = {}) {
  const release = takeLock(config.stateDir);
  if (!release) return { status: "busy" };
  try {
    return await runLocked(config, { fresh, echo });
  } finally {
    release();
  }
}



