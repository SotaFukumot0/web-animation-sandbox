import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AdditiveBlending, Vector3, Group, type Object3D } from "three";
import { worldMapLayout, peakHeightScale } from "./WorldMapLayout";

import { WorldMapMarkerPanel } from "./WorldMapMarkerPanel";

export type WorldMapMarkerData = {
  id: number | string;
  name: string;
  color: string;
  description?: string;
  panelMotion?: "slide" | "rectangle";
};

export type WorldMapMarkerFocus = { target: Group; cameraFocusPoint: Group };

type WorldMapMarkersProps<T extends WorldMapMarkerData> = {
  mask: ImageData;
  markers: readonly T[];
  columns?: number;
  height?: number;
  sizeScale?: number;
  heightLocked?: boolean;
  focusTarget?: Object3D | null;
  onMarkerClick?: (marker: T, origin: Group, cameraFocusPoint: Group) => void;
  onFocusPointsChange?: (
    points: ReadonlyMap<WorldMapMarkerData["id"], WorldMapMarkerFocus>,
  ) => void;
};

const markerRadius = 0.014;
const liftHeight = 0.022;
const dragThreshold = 5;
const markerAngularSpeed = -0.85 / 3;

export function WorldMapMarkers<T extends WorldMapMarkerData>({
  mask,
  markers,
  columns = 72,
  height = 0.019,
  sizeScale = 1,
  heightLocked = false,
  focusTarget = null,
  onMarkerClick,
  onFocusPointsChange,
}: WorldMapMarkersProps<T>) {
  const placements = useMemo(() => {
    const cells = worldMapLayout(mask, Math.max(1, Math.round(columns / sizeScale)));
    if (markers.length > cells.length)
      throw new RangeError("WorldMap needs one land cell per marker");
    return markers.map((marker, index) => {
      const pick = index + Math.floor(Math.random() * (cells.length - index));
      [cells[index], cells[pick]] = [cells[pick], cells[index]];
      const axis = new Vector3().randomDirection();
      return { marker, cell: cells[index], axis };
    });
  }, [mask, markers, columns, sizeScale]);
  const halo = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, "rgba(255,255,255,0.65)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
    }
    return canvas;
  }, []);
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const pointerEvents = useThree((state) => state.events);
  const [hovered, setHovered] = useState<T["id"] | null>(null);
  const [selected, setSelected] = useState<T["id"] | null>(null);
  const active = hovered ?? selected;
  const gesture = useRef({ id: -1, x: 0, y: 0, dragged: false, touch: false });
  const mouseInside = useRef(false);
  const layer = useRef<Group>(null);
  const models = useRef(new Map<T["id"], Group>());
  const cameraFocusPoints = useRef(new Map<T["id"], Group>());
  useLayoutEffect(() => {
    if (!onFocusPointsChange) return;
    const points = new Map<WorldMapMarkerData["id"], WorldMapMarkerFocus>();
    for (const { marker } of placements) {
      const cameraFocusPoint = cameraFocusPoints.current.get(marker.id);
      const target = cameraFocusPoint?.parent;
      if (cameraFocusPoint && target instanceof Group) {
        points.set(marker.id, { target, cameraFocusPoint });
      }
    }
    onFocusPointsChange(points);
    return () => onFocusPointsChange(new Map());
  }, [onFocusPointsChange, placements]);
  const surfaceHeight = height * sizeScale;
  const baseHeight = surfaceHeight - markerRadius * 0.4;
  const panelOffset = surfaceHeight * peakHeightScale + 0.003 - baseHeight;

  useEffect(() => {
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      gesture.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        dragged: false,
        touch: event.pointerType === "touch",
      };
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== gesture.current.id) return;
      move(event);
      gesture.current.id = -1;
    };
    const move = (event: PointerEvent) => {
      const start = gesture.current;
      if (
        event.pointerId === start.id &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) >= dragThreshold
      ) {
        start.dragged = true;
      }
    };
    const hover = (event: PointerEvent) => {
      mouseInside.current = event.pointerType !== "touch";
    };
    const leave = () => {
      mouseInside.current = false;
      setHovered(null);
    };
    const cancel = () => {
      gesture.current.dragged = true;
    };
    canvas.addEventListener("pointerdown", down, true);
    canvas.addEventListener("pointermove", hover);
    canvas.addEventListener("pointerleave", leave);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    invalidate();
    return () => {
      canvas.removeEventListener("pointerdown", down, true);
      canvas.removeEventListener("pointermove", hover);
      canvas.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
    };
  }, [canvas, invalidate]);

  useFrame(({ camera }, delta) => {
    if (!placements.length) return;
    camera.updateMatrixWorld();
    layer.current?.updateWorldMatrix(true, true);
    if (mouseInside.current && gesture.current.id === -1) pointerEvents.update?.();
    const step = Math.min(delta, 1 / 30);
    for (const { marker, axis } of placements) {
      const model = models.current.get(marker.id);
      if (!model) continue;
      model.rotateOnAxis(axis, step * markerAngularSpeed);
      if (focusTarget || !heightLocked) {
        const shouldLift = focusTarget ? model.parent === focusTarget : active === marker.id;
        const target = shouldLift ? liftHeight : 0;
        model.position.y += (target - model.position.y) * (1 - Math.exp(-12 * step));
      }
    }
    invalidate();
  });

  return (
    <group ref={layer}>
      {placements.map(({ marker, cell }) => {
        const focused =
          focusTarget !== null && models.current.get(marker.id)?.parent === focusTarget;
        return (
          <group key={marker.id} position={[cell.x, baseHeight, cell.z]}>
            <group
              position-y={liftHeight}
              ref={(point) => {
                if (point) cameraFocusPoints.current.set(marker.id, point);
                else cameraFocusPoints.current.delete(marker.id);
              }}
            />
            <group
              ref={(model) => {
                if (model) models.current.set(marker.id, model);
                else models.current.delete(marker.id);
              }}
            >
              <mesh renderOrder={focused ? 20 : 24}>
                <dodecahedronGeometry args={[markerRadius, 0]} />
                <meshStandardMaterial
                  color={marker.color}
                  emissive={marker.color}
                  emissiveIntensity={0.55}
                  roughness={0.42}
                  transparent
                  depthTest={!focused}
                  depthWrite={false}
                />
              </mesh>
              <sprite scale={[0.055, 0.055, 1]} renderOrder={focused ? 19 : 23}>
                <spriteMaterial
                  color={marker.color}
                  blending={AdditiveBlending}
                  transparent
                  opacity={0.3}
                  depthTest={!focused}
                  depthWrite={false}
                >
                  <canvasTexture attach="map" args={[halo]} />
                </spriteMaterial>
              </sprite>
            </group>
            <mesh
              position-y={liftHeight / 2}
              onPointerMove={(event) => {
                event.stopPropagation();
                if (event.pointerType !== "touch" && event.buttons === 0) setHovered(marker.id);
              }}
              onPointerOut={() => setHovered((current) => (current === marker.id ? null : current))}
              onClick={(event) => {
                event.stopPropagation();
                if (event.delta >= dragThreshold || gesture.current.dragged) return;
                if (gesture.current.touch) {
                  setSelected((current) => (current === marker.id ? null : marker.id));
                }
                const origin = event.eventObject.parent;
                const cameraFocusPoint = cameraFocusPoints.current.get(marker.id);
                if (origin instanceof Group && cameraFocusPoint)
                  onMarkerClick?.(marker, origin, cameraFocusPoint);
              }}
            >
              <sphereGeometry args={[markerRadius + liftHeight / 2, 12, 8]} />
              <meshBasicMaterial visible={false} />
            </mesh>
            {(focusTarget ? focused : active === marker.id) && (
              <group position-y={panelOffset}>
                <WorldMapMarkerPanel marker={marker} />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}
