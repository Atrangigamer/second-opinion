import { execFileSync } from "node:child_process";

export const project = "Atrangigamer_second-opinion";
export const gitExecutable = process.platform === "win32" ? "C:/Program Files/Git/cmd/git.exe" : "/usr/bin/git";
export function checkout() {
  const git = (...args) => execFileSync(gitExecutable, args, { encoding:"utf8", timeout:5000, windowsHide:true }).trim();
  return { revision:git("rev-parse","HEAD"), dirty:!!git("status","--porcelain","--untracked-files=normal") };
}

async function query(path) {
  const result = await fetch("https://sonarcloud.io/api/" + path, { signal: AbortSignal.timeout(12000), redirect:"error" });
  if (!result.ok) throw new Error("Cloud analysis unavailable");
  return result.json();
}

// The analysis ID pins the gate even when a new analysis starts between requests.
export async function readGate(local = checkout(), get = query) {
  if (local.dirty) return { status:"HOLD", reason:"uncommitted files" };
  const { analyses } = await get("project_analyses/search?project=" + project + "&ps=1");
  const analysis = analyses?.[0];
  if (!analysis?.key || analysis.revision !== local.revision) return { status:"HOLD", reason:"analysis missing or stale" };
  const { projectStatus } = await get("qualitygates/project_status?analysisId=" + encodeURIComponent(analysis.key));
  const ok = projectStatus?.status === "OK" && projectStatus.conditions?.length > 0 &&
    projectStatus.conditions.every(c => c.status === "OK");
  return { status:ok ? "OK":"HOLD", revision:local.revision, analysis:analysis.key,
    reason:ok ? "all reported conditions passed":"gate failed or incomplete" };
}

