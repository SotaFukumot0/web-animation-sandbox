import { MathUtils } from "three";

export function voxcelCloudLayout(count: number, depth: number) {
  // Keep the noise and flight paths reproducible across React remounts.
  let seed = 73;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, (_, i) => {
    const lane = (2 * (i + 0.5)) / count - 1;
    const z = Math.sign(lane) * Math.sqrt(Math.abs(lane)) * depth * 0.41;
    const x = (((0.09 + i * 0.618) % 1) - 0.5) * 1.1;
    const speedScale = 0.85 + random() * 0.3;
    const noise = Array.from({ length: 11 * 9 }, random);
    const heights = new Float32Array(9 * 7);
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 9; col++) {
        const k = (row + 1) * 11 + col + 1;
        const value =
          (2 * noise[k] + noise[k - 1] + noise[k + 1] + noise[k - 11] + noise[k + 11]) / 6;
        const distance = ((col - 4) / 4) ** 2 + ((row - 3) / 3) ** 2;
        const density = value - distance * 0.34;
        if (density > 0.27 || distance === 0) heights[row * 9 + col] = density > 0.5 ? 0.56 : 0.4;
      }
    }
    return { x, z, speedScale, ...cloudFaces(heights) };
  });
}

export function cloudVisibility(x: number, z: number, depth: number) {
  const radius = Math.hypot(x, z / depth);
  return (
    MathUtils.smoothstep(radius, 0.08, 0.29) * (1 - MathUtils.smoothstep(Math.abs(x), 0.46, 0.64))
  );
}

function cloudFaces(heights: Float32Array) {
  const positions: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  function face(vertices: number[], light: number) {
    const n = positions.length / 3;
    positions.push(...vertices);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    for (let i = 0; i < 4; i++) colors.push(light, 0.4 + light * 0.6, 0.65 + light * 0.35);
  }
  heights.forEach((h, i) => {
    if (!h) return;
    const col = i % 9;
    const x = col - 4.5;
    const z = Math.floor(i / 9) - 3.5;
    const X = x + 1;
    const Z = z + 1;
    face([x, h, z, x, h, Z, X, h, Z, X, h, z], 1);
    face([x, 0, z, X, 0, z, X, 0, Z, x, 0, Z], 0.42);
    // Only emit the exposed part of a step between adjacent cells.
    const left = col === 0 ? 0 : heights[i - 1];
    const right = col === 8 ? 0 : heights[i + 1];
    const back = heights[i - 9] ?? 0;
    const front = heights[i + 9] ?? 0;
    if (left < h) face([x, left, z, x, left, Z, x, h, Z, x, h, z], 0.54);
    if (right < h) face([X, right, Z, X, right, z, X, h, z, X, h, Z], 0.54);
    if (back < h) face([X, back, z, x, back, z, x, h, z, X, h, z], 0.68);
    if (front < h) face([x, front, Z, X, front, Z, X, h, Z, x, h, Z], 0.68);
  });
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint16Array(indices),
  };
}
