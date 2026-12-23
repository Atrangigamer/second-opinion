// Published formulas, used only to sort findings for a person. Nothing here is medical advice.

const byName = (a, b) => a.localeCompare(b);

function requireNumbers(values) {
  if (!values.every(Number.isFinite)) throw new TypeError("A reference value needs every input as a finite number");
}

function matches(value, expected, tolerance) {
  return Math.abs(value - expected) <= 1e-9 + tolerance * Math.max(Math.abs(value), Math.abs(expected));
}

/** (Na + K) - (Cl + HCO3), or without K. https://www.ncbi.nlm.nih.gov/books/NBK539757/ */
export function expectedAnionGap({ sodium, chloride, bicarbonate, potassium }, includePotassium) {
  const cations = includePotassium ? [sodium, potassium] : [sodium];
  requireNumbers([...cations, chloride, bicarbonate]);
  return cations.reduce((sum, value) => sum + value, 0) - (chloride + bicarbonate);
}

/**
 * Devine: 50 kg (male) or 45.5 kg (female), plus 2.3 kg for each inch over 60.
 * It is stated only for heights of 60 inches and over, so anything shorter has no reference value.
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC4841935
 */
export function expectedIdealWeight({ heightCm, sex }) {
  requireNumbers([heightCm]);
  if (sex !== "male" && sex !== "female") throw new TypeError("The formula is defined for male and female only");
  const inches = heightCm / 2.54;
  if (inches < 60) return undefined;
  const base = sex === "male" ? 50 : 45.5;
  return base + 2.3 * (inches - 60);
}

/** Mosteller, in square metres. https://pubmed.ncbi.nlm.nih.gov/3657876/ and https://pmc.ncbi.nlm.nih.gov/articles/PMC8356100 */
export function expectedSurfaceArea({ weightKg, heightCm }) {
  requireNumbers([weightKg, heightCm]);
  return Math.sqrt(weightKg * heightCm / 3600);
}

/** Says which answers differ from one published formula. A person decides what that means. */
export function compareWithReference({ worst }, expected, tolerance = 0.005) {
  if (!Number.isFinite(expected)) return { matches: [], differs: [], status: "no-reference" };
  const names = Object.keys(worst.values).sort(byName);
  const agrees = name => matches(worst.values[name], expected, tolerance);
  return { expected, matches: names.filter(agrees), differs: names.filter(name => !agrees(name)), status: "needs-review" };
}
