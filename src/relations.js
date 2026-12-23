function checked(dose, input) {
  const result = dose(input);
  if (![result?.perDose, result?.perDay, result?.times].every(Number.isFinite)) throw new TypeError("Invalid output");
  return result;
}

export function checkDoseRelations(implementation, dose, cases, { tolerance = 0.005, step = 0, kgOnly = false } = {}) {
  const failures = [];
  for (const input of cases) {
    function compare(relation, expected, actual, rounding) {
      const margin = Math.max(rounding, tolerance * Math.max(Math.abs(expected), Math.abs(actual)));
      if (Math.abs(expected - actual) > margin + 1e-9) failures.push({ relation, implementation, caseId: input.caseId, expected, actual });
    }
    const { perDose, times, perDay } = checked(dose, input);
    compare("doses-add-up-to-day", perDay, perDose * times, step * (times + 1) / 2);
    if (kgOnly) continue;
    const weight = input.weight * (input.unit === "lb" ? 0.45359237 : 1);
    const kg = checked(dose, { ...input, weight, unit: "kg" });
    const lb = checked(dose, { ...input, weight: weight / 0.45359237, unit: "lb" });
    compare("unit-does-not-matter", kg.perDose, lb.perDose, step);
  }
  return failures;
}
