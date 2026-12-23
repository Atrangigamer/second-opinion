import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { findDisagreements } from "./agreement-graph.js";

const names = ["medcalc-core","clinical-calculators-br","usmle-clinical-reference"];
const steps = [0.1, 0, 0.1]; // the rounding each library documents
export const SHORT_HEIGHT = "ideal body weight, below 60 inches";
export const SURFACE_AREA = "body surface area, Mosteller";
export const POTASSIUM_INCLUDED = "anion gap, potassium included";

function runProbe(seed) {
  const dir = fileURLToPath(new URL("../vendor/", import.meta.url));
  const raw = execFileSync(process.execPath, ["--permission", "--allow-fs-read=" + dir, join(dir,"probe.js"), String(seed)],
    { env:{}, timeout:5000, windowsHide:true, encoding:"utf8" });
  const result = JSON.parse(raw);
  if (result.gap?.length !== 3 || result.weight?.length !== 8 || result.area?.length !== 4) throw new Error("Incomplete comparison");
  return result;
}

function observe(quantity, caseId, values, count, rounding = steps) {
  if (values.length !== count || !values.every(Number.isFinite)) throw new Error("Bad probe output");
  return values.map((value, i) => ({ implementation:names[i], value, step:rounding[i], quantity, caseId }));
}

export function probe(seed) {
  const rows = runProbe(seed).gap;
  const observations = rows.flatMap(row => {
    const caseId = "K-" + row.inputs.potassium;
    return [...observe("anion gap, potassium excluded", caseId, row.excluded, 3), ...observe(POTASSIUM_INCLUDED, caseId, row.included, 2)];
  });
  return { rows, findings:findDisagreements(observations), names };
}

export function probeWeight(seed) {
  const rows = runProbe(seed).weight;
  const observations = rows.flatMap(({ inputs, values }) =>
    observe(inputs.heightCm < 152.4 ? SHORT_HEIGHT : "ideal body weight, 60 inches and over", inputs.sex + "-" + inputs.heightCm, values, 2));
  return { rows, findings:findDisagreements(observations), names };
}

export function probeArea(seed) {
  const rows = runProbe(seed).area;
  const observations = rows.flatMap(({ inputs, values }) => observe(SURFACE_AREA, inputs.weightKg + "kg-" + inputs.heightCm, values, 2, [0.01, 0]));
  return { rows, findings:findDisagreements(observations), names };
}
