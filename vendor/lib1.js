// Selected unchanged functions. See LICENSE-1.txt
// https://github.com/Rodrygosl/clinical-calculators-br/blob/81c9670d78172b57fc56003a0708c93ed5878f76/src/index.js
function requireFinite(name, value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number, received: ${String(value)}`);
  }
  return value;
}

function requirePositive(name, value) {
  requireFinite(name, value);
  if (value <= 0) {
    throw new RangeError(`${name} must be > 0, received: ${value}`);
  }
  return value;
}

export function anionGap({ sodiumMeqL, chlorideMeqL, bicarbonateMeqL, potassiumMeqL, includePotassium = false }) {
  requirePositive("sodiumMeqL", sodiumMeqL);
  requirePositive("chlorideMeqL", chlorideMeqL);
  requirePositive("bicarbonateMeqL", bicarbonateMeqL);
  let cations = sodiumMeqL;
  if (includePotassium) {
    requirePositive("potassiumMeqL", potassiumMeqL);
    cations += potassiumMeqL;
  }
  return cations - (chlorideMeqL + bicarbonateMeqL);
}

function normalizeSex(sex) {
  if (typeof sex !== "string") {
    throw new TypeError(`sex must be "female" or "male", received: ${String(sex)}`);
  }
  const s = sex.trim().toLowerCase();
  if (s === "female" || s === "f") return "female";
  if (s === "male" || s === "m") return "male";
  throw new RangeError(`sex must be "female" or "male", received: ${sex}`);
}

export function idealBodyWeightDevine({ heightCm, sex }) {
  requirePositive("heightCm", heightCm);
  if (heightCm < 100 || heightCm > 250) {
    throw new RangeError(`heightCm looks implausible for Devine IBW, received: ${heightCm}`);
  }
  const s = normalizeSex(sex);
  const inchesOverFiveFeet = heightCm / 2.54 - 60;
  return (s === "female" ? 45.5 : 50) + 2.3 * inchesOverFiveFeet;
}

export function bodySurfaceAreaMosteller(weightKg, heightCm) {
  requirePositive("weightKg", weightKg);
  requirePositive("heightCm", heightCm);
  if (heightCm < 30 || heightCm > 300) {
    throw new RangeError(`heightCm looks implausible, received: ${heightCm}`);
  }
  return Math.sqrt((heightCm * weightKg) / 3600);
}
