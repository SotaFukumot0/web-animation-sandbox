import { useCallback, useMemo, useState } from "react";

const weights = { map: 25, renderer: 30, scene: 35, frame: 10 };
export type WorldMapLoadingStage = keyof typeof weights;
export type WorldMapLoadingState = {
  isLoaded: boolean;
  loadingProgression: number;
  status: "loading" | "loaded" | "error";
  error: Error | null;
};
export type WorldMapLoadingReporter = {
  complete: (stage: WorldMapLoadingStage) => void;
  fail: (error: Error) => void;
};

export function useWorldMapLoading() {
  const [completed, setCompleted] = useState<ReadonlySet<WorldMapLoadingStage>>(() => new Set());
  const [error, setError] = useState<Error | null>(null);
  const complete = useCallback((stage: WorldMapLoadingStage) => {
    setCompleted((current) => (current.has(stage) ? current : new Set([...current, stage])));
  }, []);
  const fail = useCallback((reason: Error) => setError((current) => current ?? reason), []);
  const loading = useMemo(() => ({ complete, fail }), [complete, fail]);
  const canRender = completed.has("map") && completed.has("renderer") && completed.has("scene");
  const isLoaded = canRender && completed.has("frame") && !error;
  const percent = [...completed].reduce((sum, stage) => sum + weights[stage], 0);
  const loadingProgression = isLoaded ? 1 : Math.min(percent, 99) / 100;
  const status = error ? "error" : isLoaded ? "loaded" : "loading";
  return { isLoaded, loadingProgression, status, error, loading, canRender } as const;
}
