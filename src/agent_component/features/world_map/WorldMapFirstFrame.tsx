import { useEffect, useRef } from "react";
import { addAfterEffect, useFrame, useThree } from "@react-three/fiber";
import type { WorldMapLoadingReporter } from "./UseWorldMapLoading";

export function WorldMapFirstFrame({
  ready,
  loading,
}: {
  ready: boolean;
  loading: WorldMapLoadingReporter;
}) {
  const rendered = useRef(false);
  const invalidate = useThree((state) => state.invalidate);
  useFrame(() => {
    if (ready) rendered.current = true;
  });
  useEffect(() => {
    if (!ready) return;
    const unsubscribe = addAfterEffect(() => {
      if (!rendered.current) return;
      unsubscribe();
      loading.complete("frame");
    });
    invalidate();
    return unsubscribe;
  }, [ready, loading, invalidate]);
  return null;
}
