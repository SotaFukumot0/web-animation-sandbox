export function worldMapLayout(
  mask: Pick<ImageData, "width" | "height" | "data">,
  columns: number,
) {
  if (!Number.isSafeInteger(columns) || columns < 1) throw new RangeError("Invalid column count");
  const { width, height, data } = mask;
  const pitch = 1 / columns;
  const step = (pitch * Math.sqrt(3)) / 2;
  const depth = height / width;
  const cells: { x: number; z: number }[] = [];
  for (let row = 0; (row + 0.5) * step < depth; row++) {
    const v = (row + 0.5) * step;
    for (let column = 0; column < columns; column++) {
      const u = (column + 0.5 + (row % 2) * 0.5) * pitch;
      if (u >= 1) continue;
      const index = 4 * (Math.floor(v * width) * width + Math.floor(u * width));
      if (data[index] * data[index + 3] >= 128 * 255) cells.push({ x: u - 0.5, z: v - depth / 2 });
    }
  }
  return cells;
}
const profileRingRadius = 4.5;
const profileRadius = 7;
const depressionPreserveRadius = 2.2;
export const deformationRadius = 4;
export const peakHeightScale = 1.8;

export function worldMapHeightScale(distance: number) {
  if (distance >= deformationRadius) return 1;
  // Keep the original depression curve and compress the surrounding ring.
  const profileDistance =
    distance <= depressionPreserveRadius
      ? distance
      : depressionPreserveRadius +
        ((distance - depressionPreserveRadius) / (deformationRadius - depressionPreserveRadius)) *
          (profileRadius - depressionPreserveRadius);
  const inner = profileDistance <= profileRingRadius;
  const fraction = inner
    ? profileDistance / profileRingRadius
    : (profileDistance - profileRingRadius) / (profileRadius - profileRingRadius);
  const smooth = fraction * fraction * (3 - 2 * fraction);
  return inner
    ? 0.3 + (peakHeightScale - 0.3) * smooth
    : peakHeightScale - (peakHeightScale - 1) * smooth;
}
