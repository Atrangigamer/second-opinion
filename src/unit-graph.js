function route(graph, start, end) {
  const queue = [{ node: start, edges: [], scale: 0 }];
  const seen = new Set([start]);
  for (const path of queue) {
    if (path.node === end) return path;
    for (const link of graph.get(path.node) ?? []) {
      if (seen.has(link.node)) continue;
      seen.add(link.node);
      queue.push({ node: link.node, edges: [...path.edges, link.edge], scale: path.scale + link.scale });
    }
  }
}

export function checkUnitGraph(edges, { tolerance = 0.005 } = {}) {
  const graph = new Map(), findings = [];
  function add(a, node, scale, edge) {
    if (!graph.has(a)) graph.set(a, []);
    graph.get(a).push({ node, scale, edge });
  }
  for (const edge of edges) {
    const { from, to, factor } = edge;
    if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(1 / factor)) throw new RangeError("Invalid scale");
    const path = route(graph, from, to);
    const scale = Math.log(factor);
    if (!path) {
      add(from, to, scale, edge);
      add(to, from, -scale, edge);
      continue;
    }
    const ratio = Math.exp(Math.abs(path.scale - scale));
    if (ratio > 1 + tolerance) findings.push({ kind: "unit-loop", ratio, edges: [...path.edges, edge] });
  }
  return findings;
}
