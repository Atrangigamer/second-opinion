// Joins each finding with the inputs behind it and the published formula for that quantity.
import { POTASSIUM_INCLUDED } from "./pinned.js";
import { expectedAnionGap, expectedIdealWeight, expectedSurfaceArea } from "./reference.js";

const none = { rows: [], findings: [] };
const kinds = [
  { part: "pinned", source: "https://www.ncbi.nlm.nih.gov/books/NBK539757/", code: "anionGap",
    caseId: inputs => "K-" + inputs.potassium, expected: (inputs, quantity) => expectedAnionGap(inputs, quantity === POTASSIUM_INCLUDED),
    formula: quantity => quantity === POTASSIUM_INCLUDED ? "(sodium + potassium) - (chloride + bicarbonate)" : "sodium - (chloride + bicarbonate)" },
  { part: "weight", source: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4841935", code: "idealBodyWeightDevine",
    caseId: inputs => inputs.sex + "-" + inputs.heightCm, expected: expectedIdealWeight,
    formula: () => "50 kg (male) or 45.5 kg (female), plus 2.3 kg for each inch over 60" },
  { part: "area", source: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8356100", code: "surfaceArea",
    caseId: inputs => inputs.weightKg + "kg-" + inputs.heightCm, expected: expectedSurfaceArea,
    formula: () => "square root of (weight in kg x height in cm / 3600)" }
];

/** Reports saved by older versions have no weight or area part. */
export function explain(packet) {
  return kinds.flatMap(({ part, source, code, caseId, expected, formula }) => {
    const { rows, findings } = packet[part] ?? none;
    return findings.map(finding => {
      const { inputs } = rows.find(row => caseId(row.inputs) === finding.worst.caseId);
      return { finding, inputs, source, code, expected: expected(inputs, finding.quantity), formula: formula(finding.quantity) };
    });
  });
}
