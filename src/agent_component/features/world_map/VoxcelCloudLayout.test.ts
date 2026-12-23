import { expect, it } from "vitest";
import { cloudVisibility, voxcelCloudLayout } from "./VoxcelCloudLayout";

it("keeps thin clouds concentrated in the outer lanes", () => {
  const clouds = voxcelCloudLayout(7, 0.65);
  expect(clouds.filter(({ z }) => Math.abs(z) < 0.13)).toHaveLength(1);
  for (const { positions, indices, colors } of clouds) {
    expect(colors.length).toBe(positions.length);
    expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
    const heights = positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...heights)).toBeCloseTo(0.56);
    expect(Math.min(...heights)).toBe(0);
  }
  expect(voxcelCloudLayout(0, 1)).toEqual([]);
});

it("fades the center and both ends of the travel path", () => {
  expect(cloudVisibility(0, 0, 0.65)).toBe(0);
  expect(cloudVisibility(0, 0.22, 0.65)).toBe(1);
  expect(cloudVisibility(-0.64, 0.2, 0.65)).toBe(0);
  expect(cloudVisibility(0.64, 0.2, 0.65)).toBe(0);
});
