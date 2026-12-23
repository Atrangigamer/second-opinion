import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { findDisagreements } from "./agreement-graph.js";

export function probe(seed) {
  const dir = fileURLToPath(new URL("../vendor/", import.meta.url));
  const raw = execFileSync(process.execPath, ["--permission", "--allow-fs-read=" + dir, join(dir,"probe.js"), String(seed)],
    { env:{}, timeout:5000, windowsHide:true, encoding:"utf8" });
  const rows = JSON.parse(raw);
  if (rows.length !== 3) throw new Error("Incomplete comparison");
  const names = ["medcalc-core","clinical-calculators-br","usmle-clinical-reference"];
  const observations = [];
  for (const row of rows) {
    for (const variant of ["excluded","included"]) {
      const values = row[variant];
      if (values.length !== (variant === "included" ? 2 : 3) || !values.every(Number.isFinite)) throw new Error("Bad probe output");
      values.forEach((value, i) => observations.push({ implementation:names[i], value, step:i === 1 ? 0 : 0.1,
        quantity: "anion gap, potassium " + variant, caseId:"K-" + row.inputs.potassium }));
    }
  }
  return { rows, findings:findDisagreements(observations), names };
}
