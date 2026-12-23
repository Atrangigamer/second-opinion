function compareNames(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function gap(a, b, tolerance) {
  if (a.value === b.value) return 0;
  if (![a.value, b.value].every(Number.isFinite)) return Infinity;
  const scale = Math.max(Math.abs(a.value), Math.abs(b.value));
  const margin = Math.max(tolerance * scale, ((a.step ?? 0) + (b.step ?? 0)) / 2);
  const delta = Math.abs(a.value - b.value);
  return delta <= margin + 1e-9 ? 0 : delta / scale;
}

function tableFor(rows) {
  const table = new Map();
  for (const row of rows) {
    const { value, caseId, implementation } = row;
    if (typeof value !== "number" && value !== "refused") throw new TypeError("Invalid observation");
    if (!table.has(caseId)) table.set(caseId, new Map());
    if (table.get(caseId).has(implementation)) throw new RangeError("Duplicate observation");
    table.get(caseId).set(implementation, row);
  }
  return table;
}

function pairs(table, tolerance) {
  const matches = new Map(), differences = [];
  for (const [caseId, row] of table) {
    const keys = [...row.keys()].sort(compareNames);
    for (const [i, a] of keys.entries()) {
      for (const b of keys.slice(i + 1)) {
        const delta = gap(row.get(a), row.get(b), tolerance);
        const key = JSON.stringify([a, b]);
        if (delta) differences.push({ a, b, delta, caseId });
        matches.set(key, !delta && matches.get(key) !== false);
      }
    }
  }
  return { matches, differences };
}

function inspect(quantity, rows, tolerance) {
  const table = tableFor(rows);
  const { matches, differences } = pairs(table, tolerance);
  if (!differences.length) return [];
  const names = [...new Set(rows.map(r => r.implementation))].sort(compareNames);
  const group = a => names.filter(b => a === b || matches.get(JSON.stringify([a,b].sort(compareNames))));
  // Every member of an isolated complete component has the same closed neighbourhood.
  const majority = names.map(group).find(g => g.length > names.length / 2 &&
    g.every(a => JSON.stringify(group(a)) === JSON.stringify(g))) ?? [];
  const crossing = differences.filter(d => majority.includes(d.a) !== majority.includes(d.b));
  const outliers = names.filter(n => !majority.includes(n) && crossing.some(d => d.a === n || d.b === n));
  const candidates = crossing.length ? crossing : differences;
  const { caseId } = candidates.reduce((x,y) => y.delta > x.delta ? y : x, candidates[0]);
  const values = Object.fromEntries([...table.get(caseId)].sort(([a],[b]) => compareNames(a,b)).map(([n,r]) => [n,r.value]));
  return [{ kind: majority.length ? "outlier" : "dispute", quantity, majority, outliers, worst: { caseId, values } }];
}

export function findDisagreements(observations, { tolerance = 0.005 } = {}) {
  return [...Map.groupBy(observations, r => r.quantity)].flatMap(([q, rows]) => inspect(q, rows, tolerance));
}

