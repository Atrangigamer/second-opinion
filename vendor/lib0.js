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
