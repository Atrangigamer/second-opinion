// Selected unchanged functions. See LICENSE-2.txt
// https://github.com/usmlex/usmle-clinical-reference/blob/f6fad8428178fbfc38fe847511dee9e2fa067ba5/src/calculators.mjs
export function computeAnionGap({ sodium, chloride, bicarbonate, albumin = 4.0 }) {
  const anionGap = sodium - (chloride + bicarbonate);
  const correctedAnionGap = anionGap + 2.5 * (4.0 - albumin);
  return {
    anionGap: Number(anionGap.toFixed(1)),
    correctedAnionGap: Number(correctedAnionGap.toFixed(1)),
    isElevated: correctedAnionGap > 12,
  };
}
