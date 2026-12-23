const catalog = {
  FLAG: "Compare both includePotassium branches against the pinned source contracts. Hold for human review.",
  UNITS: "Replay equivalent kg and lb inputs with and without the shared adapter mutation.",
  TOTAL: "Check whether the synthetic fixture's repeated outputs sum to its stated total.",
  LOOP: "Trace all edges of the inconsistent conversion loop. No single edge is presumed wrong."
};

export function validateQueue(packet, text) {
  const expected = [];
  if (packet.pinned.findings.length) expected.push("FLAG");
  if (packet.shared.violations.length) expected.push("UNITS");
  if (packet.normal.violations.some(v=>v.relation==="doses-add-up-to-day")) expected.push("TOTAL");
  if (packet.loops.length) expected.push("LOOP");
  const proposed = text.trim().split(/[\s,]+/);
  const valid = proposed.length===expected.length && expected.every(k=>proposed.includes(k));
  return { status:valid ? "Validated model ordering" : "Model ordering refused. Evidence order retained",
    tasks:(valid?proposed:expected).map(k=>k+" — "+catalog[k]) };
}
