import { useCallback, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { easeOutCubic } from "../../core/lib/Easing";
import { worldMapSettings } from "./WorldMapSettings";

export function useWorldMapEntrance(isLoaded: boolean) {
  const terrain = useRef<Group>(null);
  const start = useRef<number | null>(null);
  const complete = useRef(false);
  const isEntranceComplete = useCallback(() => complete.current, []);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (isLoaded) invalidate();
  }, [isLoaded, invalidate]);
  useFrame(() => {
    if (!isLoaded || !terrain.current || complete.current) return;
    const now = performance.now();
    start.current ??= now;
    const { scale, durationMs } = worldMapSettings.entrance;
    const time = durationMs > 0 ? Math.min((now - start.current) / durationMs, 1) : 1;
    const remaining = 1 - easeOutCubic(time);
    terrain.current.scale.setScalar(1 - (1 - scale) * remaining);
    terrain.current.rotation.y = -Math.PI * 2 * remaining;
    complete.current = time === 1;
    if (!complete.current) invalidate();
  }, -2);
  return { terrain, isEntranceComplete };
}
