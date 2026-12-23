export type WorldMapLandmark = {
  url: string;
  count: number;
  route?: { dashSize: number; gapSize: number };
  rotatingRings?: boolean;
  rotatingRingScale?: number;
};
export type Cell = { x: number; z: number };

function orientation(a: Cell, b: Cell, c: Cell) {
  const cross = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  return Math.abs(cross) < 1e-10 ? 0 : Math.sign(cross);
}

function touchesSegment(a: Cell, b: Cell, point: Cell) {
  return (
    point !== a &&
    point !== b &&
    point.x >= Math.min(a.x, b.x) &&
    point.x <= Math.max(a.x, b.x) &&
    point.z >= Math.min(a.z, b.z) &&
    point.z <= Math.max(a.z, b.z)
  );
}

function routesIntersect(a: Cell, b: Cell, c: Cell, d: Cell) {
  const abc = orientation(a, b, c);
  const abd = orientation(a, b, d);
  const cda = orientation(c, d, a);
  const cdb = orientation(c, d, b);
  return (
    (abc * abd < 0 && cda * cdb < 0) ||
    (abc === 0 && touchesSegment(a, b, c)) ||
    (abd === 0 && touchesSegment(a, b, d)) ||
    (cda === 0 && touchesSegment(c, d, a)) ||
    (cdb === 0 && touchesSegment(c, d, b))
  );
}

export function layoutWorldMapRoutes(cells: Cell[], symbols: readonly WorldMapLandmark[]) {
  const available = cells.map((cell, index) => ({ ...cell, index }));
  const points: (Cell & { index: number; symbol: number })[] = [];
  for (const [symbol, { count }] of symbols.entries()) {
    for (let i = 0; i < count && available.length; i++) {
      // Sample several cells to reduce clustering while keeping the layout random.
      let pick = 0;
      let best = -1;
      for (let trial = 0; trial < 12; trial++) {
        const candidate = Math.floor(Math.random() * available.length);
        const { x, z } = available[candidate];
        let nearest = Infinity;
        for (const point of points)
          nearest = Math.min(nearest, Math.hypot(x - point.x, z - point.z));
        if (nearest > best) {
          pick = candidate;
          best = nearest;
        }
      }
      points.push({ ...available.splice(pick, 1)[0], symbol });
    }
  }
  const candidates: { from: number; to: number; distance: number }[] = [];
  const seen = new Set<string>();
  points.forEach((point, i) => {
    const neighbors = points
      .map(({ x, z, symbol }, j) => ({ j, symbol, distance: Math.hypot(x - point.x, z - point.z) }))
      .filter(({ j, symbol }) => j !== i && symbol === point.symbol)
      .sort((a, b) => a.distance - b.distance);
    for (const { j, distance } of neighbors.slice(0, 2)) {
      const key = Math.min(i, j) + ":" + Math.max(i, j);
      if (!seen.has(key)) candidates.push({ from: i, to: j, distance });
      seen.add(key);
    }
  });
  const routes: [number, number][] = [];
  candidates.sort((a, b) => a.distance - b.distance);
  for (const { from, to } of candidates) {
    if (!routes.some(([a, b]) => routesIntersect(points[from], points[to], points[a], points[b]))) {
      routes.push([from, to]);
    }
  }
  return { points, routes };
}
