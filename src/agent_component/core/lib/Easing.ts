export function easeOutCubic(progress: number) {
  return 1 - (1 - progress) ** 3;
}
