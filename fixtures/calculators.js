// Three small calculators written for the demo. They are not medical software.
// `seeded` holds two deliberate bugs, so the demo has something real to find.
const kgFrom = (weight, unit) => (unit === "lb" ? weight * 0.45359237 : weight);

export const north = {
  dose: ({ weight, unit, mgPerKg, perDay, maxPerDay }) => {
    const daily = Math.min(kgFrom(weight, unit) * mgPerKg * perDay, maxPerDay);
    return { perDose: daily / perDay, perDay: daily, times: perDay };
  }
};
export const south = {
  dose: ({ weight, unit, mgPerKg, perDay, maxPerDay }) => {
    const single = Math.min(kgFrom(weight, unit) * mgPerKg, maxPerDay / perDay);
    return { perDose: single, perDay: single * perDay, times: perDay };
  }
};
export const seeded = {
  dose: ({ weight, mgPerKg, perDay, maxPerDay }) => {
    const single = weight * mgPerKg; // seeded bug 1: pounds are treated as kilograms
    // seeded bug 2: the daily limit is applied to the total but not to each dose
    return { perDose: single, perDay: Math.min(single * perDay, maxPerDay), times: perDay };
  }
};

// Conversion factors as three files might state them. The last one is a deliberate mistake.
export const conversions = [
  { from: "kg", to: "g", factor: 1000, source: "north" },
  { from: "g", to: "mcg", factor: 1e6, source: "south" },
  { from: "kg", to: "mcg", factor: 1e6, source: "seeded" }
];
