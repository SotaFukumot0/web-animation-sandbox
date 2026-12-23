import { expect, it } from "vitest";
import { worldMapHeightScale, worldMapLayout } from "./WorldMapLayout";
const mask = { width: 4, height: 4, data: new Uint8ClampedArray(64).fill(255) };
it("staggers rows at equal neighbour distances", () => {
  const cells = worldMapLayout(mask, 4);
  expect(cells).toHaveLength(18);
  expect(Math.hypot(cells[4].x - cells[0].x, cells[4].z - cells[0].z)).toBeCloseTo(0.25);
});
it("omits holes and transparent pixels", () => {
  const data = mask.data.slice();
  data[0] = 0;
  data[7] = 0;
  expect(worldMapLayout({ ...mask, data }, 4)).toHaveLength(16);
});
it("rejects invalid spacing", () => expect(() => worldMapLayout(mask, 0)).toThrow(RangeError));

it("lowers the center, raises a ring, and restores the default height beyond it", () => {
  expect(worldMapHeightScale(0)).toBe(0.3);
  expect(worldMapHeightScale(1.125)).toBeCloseTo(0.534375);
  expect(worldMapHeightScale(2)).toBeLessThan(1);
  expect(worldMapHeightScale(3.0625)).toBeCloseTo(1.8);
  expect(worldMapHeightScale(3.9)).toBeGreaterThan(1);
  expect(worldMapHeightScale(4)).toBe(1);
  expect(worldMapHeightScale(5)).toBe(1);
});
