// Selected unchanged functions. See LICENSE-0.txt
// https://github.com/Dukk11/medcalc-core/blob/2a6da771ad750d69ba191c632468f809c4e4520b/src/electrolytes.js
function round(x, digits) {
  const f = Math.pow(10, digits);
  return Math.round(x * f) / f;
}

function assertPositive(v, name) {
  if (!Number.isFinite(v) || v <= 0) {
    throw new RangeError(`${name} must be a positive finite number, got ${v}`);
  }
}

export function anionGap({ sodium, chloride, bicarbonate, potassium, includePotassium = false }) {
  assertPositive(sodium, 'sodium');
  assertPositive(chloride, 'chloride');
  assertPositive(bicarbonate, 'bicarbonate');
  const gap = includePotassium
    ? sodium - (chloride + bicarbonate + potassium)
    : sodium - (chloride + bicarbonate);
  return { gap: round(gap, 1), reference: [3, 11] };
}

// https://github.com/Dukk11/medcalc-core/blob/2a6da771ad750d69ba191c632468f809c4e4520b/src/anthropometric.js#L70
function assertSex(sex) {
  if (sex !== 'male' && sex !== 'female') {
    throw new TypeError(`sex must be 'male' or 'female', got ${JSON.stringify(sex)}`);
  }
}

export function idealBodyWeightDevine(heightCm, sex) {
  assertPositive(heightCm, 'heightCm');
  assertSex(sex);
  const inches = heightCm / 2.54;
  const overFiveFeet = Math.max(inches - 60, 0);
  const base = sex === 'male' ? 50 : 45.5;
  return round(base + 2.3 * overFiveFeet, 1);
}

// https://github.com/Dukk11/medcalc-core/blob/2a6da771ad750d69ba191c632468f809c4e4520b/src/anthropometric.js#L57
export function bsaMosteller(weightKg, heightCm) {
  assertPositive(weightKg, 'weightKg');
  assertPositive(heightCm, 'heightCm');
  return round(Math.sqrt((heightCm * weightKg) / 3600), 2);
}
