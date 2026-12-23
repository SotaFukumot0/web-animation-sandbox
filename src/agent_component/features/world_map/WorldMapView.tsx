import { useEffect, useRef, type CSSProperties, type ReactElement } from "react";
import { Canvas } from "@react-three/fiber";
import { WorldMapBackButton } from "./WorldMapBackButton";
import { WorldMapFirstFrame } from "./WorldMapFirstFrame";
import { createWorldMapRenderer } from "./WorldMapRenderer";
import { WorldMapScene } from "./WorldMapScene";
import { worldMapSettings } from "./WorldMapSettings";
import { useWorldMapAssets } from "./UseWorldMapAssets";
import { useWorldMapFocus } from "./UseWorldMapFocus";
import { useWorldMapLoading, type WorldMapLoadingState } from "./UseWorldMapLoading";
import type { WorldMapMarkerData } from "./WorldMapMarkers";
import styles from "./WorldMapView.module.css";

export type WorldMapPalette = {
  terrain?: string;
  clouds?: string;
  shadow?: string;
  background?: string;
  uiBackground?: string;
  uiForeground?: string;
  loadingBackground?: string;
  loadingForeground?: string;
};

type WorldMapViewOptions = {
  className?: string;
  style?: CSSProperties;
  onLoadingChange?: (state: WorldMapLoadingState) => void;
  selectedMarkerId?: WorldMapMarkerData["id"] | null;
  onSelectionChange?: (id: WorldMapMarkerData["id"] | null) => void;
  showLoadingOverlay?: boolean;
  showBackButton?: boolean;
  palette?: WorldMapPalette;
};

type CustomMarkers<T extends WorldMapMarkerData> = {
  markers: readonly T[];
  onMarkerClick?: (marker: T) => void;
};

type DefaultMarkers = { markers?: undefined; onMarkerClick?: (marker: WorldMapMarkerData) => void };

export type WorldMapViewProps<T extends WorldMapMarkerData = WorldMapMarkerData> =
  WorldMapViewOptions & (CustomMarkers<T> | DefaultMarkers);

export function WorldMapView<T extends WorldMapMarkerData>(
  props: WorldMapViewOptions & CustomMarkers<T>,
): ReactElement;
export function WorldMapView(props: WorldMapViewOptions & DefaultMarkers): ReactElement;
export function WorldMapView<T extends WorldMapMarkerData>(props: WorldMapViewProps<T>) {
  if (props.markers === undefined) {
    return <WorldMapViewContent {...props} markers={worldMapSettings.markers} />;
  }
  return <WorldMapViewContent {...props} />;
}

function WorldMapViewContent<T extends WorldMapMarkerData>({
  className,
  style,
  onLoadingChange,
  markers,
  selectedMarkerId,
  onMarkerClick,
  onSelectionChange,
  showLoadingOverlay = true,
  showBackButton = true,
  palette,
}: WorldMapViewOptions & CustomMarkers<T>) {
  const { isLoaded, loadingProgression, status, error, loading, canRender } = useWorldMapLoading();
  const map = useWorldMapAssets(loading);
  const { id, focus, select, setFocusPoints } = useWorldMapFocus(
    isLoaded,
    selectedMarkerId,
    onSelectionChange,
  );
  const selected = focus ? markers.find((marker) => marker.id === id) : undefined;
  const loadingListener = useRef(onLoadingChange);
  useEffect(() => {
    loadingListener.current = onLoadingChange;
  }, [onLoadingChange]);
  useEffect(() => {
    loadingListener.current?.({ isLoaded, loadingProgression, status, error });
  }, [isLoaded, loadingProgression, status, error]);
  const viewStyle = {
    "--world-map-background": palette?.background,
    "--world-map-ui-background": palette?.uiBackground,
    "--world-map-ui-foreground": palette?.uiForeground,
    "--world-map-loading-background": palette?.loadingBackground,
    "--world-map-loading-foreground": palette?.loadingForeground,
    ...style,
  };

  return (
    <div className={className ? `${styles.view} ${className}` : styles.view} style={viewStyle}>
      {status === "error" ? (
        <p className={styles.loading} role="alert">
          {error?.message}
        </p>
      ) : (
        <>
          <Canvas
            orthographic
            frameloop="demand"
            camera={worldMapSettings.camera.initial}
            gl={({ canvas }) => {
              if (!(canvas instanceof HTMLCanvasElement)) throw new Error("HTML Canvas required");
              return createWorldMapRenderer(canvas, loading);
            }}
          >
            {map && (
              <WorldMapScene
                {...map}
                loading={loading}
                isLoaded={isLoaded}
                focusTarget={focus?.target ?? null}
                cameraFocusPoint={focus?.cameraFocusPoint ?? null}
                markers={markers}
                onFocusPointsChange={setFocusPoints}
                terrainColor={palette?.terrain}
                cloudColor={palette?.clouds}
                shadowColor={palette?.shadow}
                onMarkerClick={(marker) => {
                  if (!isLoaded) return;
                  select(marker.id);
                  onMarkerClick?.(marker);
                }}
              />
            )}
            <WorldMapFirstFrame ready={canRender} loading={loading} />
          </Canvas>
          {!isLoaded && showLoadingOverlay && (
            <p className={styles.loading} role="status">
              Loading application... {Math.floor(loadingProgression * 100)}%
            </p>
          )}
          <output className={styles.selection} aria-label="Selected marker">
            {selected && `${selected.name} (${selected.id})`}
          </output>
          {showBackButton && (
            <WorldMapBackButton hide={!focus} className={styles.back} onBack={() => select(null)} />
          )}
        </>
      )}
    </div>
  );
}
