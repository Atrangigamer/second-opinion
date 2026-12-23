import { probe, probeArea, probeWeight } from "./pinned.js";
import { north, south, seeded, conversions } from "../fixtures/calculators.js";
import { checkUnitGraph } from "./unit-graph.js";
import { findDisagreements } from "./agreement-graph.js";
import { checkDoseRelations } from "./relations.js";

function compare(implementations, cases) {
  const observations = [], violations = [];
  for (const [implementation, calculator] of Object.entries(implementations)) {
    for (const c of cases) {
      observations.push({ quantity: "fixtureOutput", implementation, caseId: c.caseId, value: calculator.dose(c).perDose });
    }
    violations.push(...checkDoseRelations(implementation, calculator.dose, cases));
  }
  return { disagreements: findDisagreements(observations), violations };
}

export function audit(seed = 0, includePinned = true) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 1000000) throw new RangeError("Invalid seed");
  const base = { unit: "kg", mgPerKg: 10, perDay: 4, maxPerDay: 400 };
  const cases = [5, 10, 11, 25, 2 + seed % 37, 1 + (seed * 17 % 103) / 7].flatMap((weight, i) =>
    [{ ...base, weight, caseId: "kg-" + i }, { ...base, unit: "lb", weight: weight / 0.45359237, caseId: "lb-" + i }]);
  const normal = compare({ north, south, seeded }, cases);
  // Inject a shared adapter fault into three paths. Two independent implementations plus a duplicate control.
  const broken = calc => ({ dose: c => calc.dose({ ...c, unit: "kg" }) });
  const shared = compare({ alpha: broken(north), beta: broken(south), gamma: broken(north) }, cases);
  const clean = compare({ north, south }, cases);
  const loops = checkUnitGraph(conversions);
  return { seed, cases, normal, shared, clean, loops, pinned: includePinned ? probe(seed) : undefined,
    weight: includePinned ? probeWeight(seed) : undefined, area: includePinned ? probeArea(seed) : undefined };
}

export function summarize(a) {
  return JSON.stringify({
    sourceDisputes: a.pinned?.findings, undefinedRange: a.weight?.findings.map(f => f.quantity), synthetic: true, seed: a.seed, cases: a.cases.length,
    controlFailures: a.clean.violations.length + a.clean.disagreements.length,
    mixed: a.normal.disagreements, brokenProperties: [...new Set(a.normal.violations.map(v => v.relation))],
    conversionLoops: a.loops.map(l => ({ ratio: Math.round(l.ratio), sources: l.edges.map(e => e.source) })),
    sharedFault: { injected: "lb mislabeled kg in every adapter", disagreementCount: a.shared.disagreements.length,
      violations: a.shared.violations.length, firstWitness: a.shared.violations[0] }
  });
}

