import { useCallback, useState } from "react";
import type { WorldMapMarkerData, WorldMapMarkerFocus } from "./WorldMapMarkers";

type MarkerId = WorldMapMarkerData["id"];

export function useWorldMapFocus(
  isLoaded: boolean,
  selectedMarkerId: MarkerId | null | undefined,
  onSelectionChange?: (id: MarkerId | null) => void,
) {
  const [internalId, setInternalId] = useState<MarkerId | null>(null);
  const [points, setFocusPoints] = useState<ReadonlyMap<MarkerId, WorldMapMarkerFocus>>(
    () => new Map(),
  );
  const id = selectedMarkerId === undefined ? internalId : selectedMarkerId;
  const focus = isLoaded && id !== null ? points.get(id) : undefined;
  const select = useCallback(
    (nextId: MarkerId | null) => {
      if (nextId === id) return;
      if (selectedMarkerId === undefined) setInternalId(nextId);
      onSelectionChange?.(nextId);
    },
    [id, onSelectionChange, selectedMarkerId],
  );
  return { id, focus, select, setFocusPoints };
}
