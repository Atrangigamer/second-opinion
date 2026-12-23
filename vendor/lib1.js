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
