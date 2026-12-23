import { createHash } from "node:crypto";
export function fingerprint({ kind, quantity, majority, outliers, worst }) {
  const sorted = (l) => [...l].sort((a, b) => a.localeCompare(b));
  return createHash("sha256").update(JSON.stringify([kind, quantity, sorted(majority), sorted(outliers), sorted(Object.keys(worst.values))])).digest("hex");
}
