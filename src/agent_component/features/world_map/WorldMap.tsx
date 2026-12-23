import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  DynamicDrawUsage,
  Matrix4,
  Plane,
  Ray,
  Raycaster,
  Vector2,
  Vector3,
  type InstancedMesh,
  type Object3D,
} from "three";
import { MeshPhysicalNodeMaterial } from "three/webgpu";
import { WorldMapRoutes, type WorldMapLandmark } from "./WorldMapRoutes";
import type { WorldMapLoadingReporter } from "./UseWorldMapLoading";
import {
  float,
  normalGeometry,
  normalView,
  positionGeometry,
  positionViewDirection,
  color as nodeColor,
} from "three/tsl";
import {
  deformationRadius,
  peakHeightScale,
  worldMapHeightScale,
  worldMapLayout,
} from "./WorldMapLayout";

export type WorldMapProps = {
  mask: ImageData;
  columns?: number;
  height?: number;
  color?: string;
  sizeScale?: number;
  gap?: number;
  reflection?: boolean;
  pointerDeformation?: boolean;
  heightLocked?: boolean;
  focusTarget?: Object3D | null;
  landmarks?: readonly WorldMapLandmark[];
  landmarkEntranceReady?: () => boolean;
  loading?: WorldMapLoadingReporter;
};

export function WorldMap({
  mask,
  columns = 72,
  height = 0.019,
  color = "#d4f8ff",
  sizeScale = 1,
  gap = 0.015,
  reflection = false,
  pointerDeformation = false,
  heightLocked = false,
  focusTarget = null,
  landmarks,
  landmarkEntranceReady,
  loading,
}: WorldMapProps) {
  if (!Number.isFinite(sizeScale) || sizeScale <= 0 || !(gap >= 0 && gap < 1)) {
    throw new RangeError("Invalid WorldMap sizeScale or gap");
  }
  const count = Math.max(1, Math.round(columns / sizeScale));
  const cells = useMemo(() => worldMapLayout(mask, count), [mask, count]);
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!reflection && !landmarks?.length) loading?.complete("scene");
  }, [landmarks, loading, reflection]);
  const canvas = useThree((state) => state.gl.domElement);
  const pointer = useRef<Vector2 | null>(null);
  const focusSettled = useRef(false);
  const animation = useMemo(
    () => ({
      heights: new Float32Array(cells.length).fill(1),
      matrix: new Matrix4(),
      inverse: new Matrix4(),
      raycaster: new Raycaster(),
      ray: new Ray(),
      plane: new Plane(new Vector3(0, 1, 0)),
      hit: new Vector3(),
    }),
    [cells],
  );
  const radius = (1 - gap) / (Math.sqrt(3) * count);
  const pillarHeight = height * sizeScale;
  const material = useMemo(() => {
    const surface = new MeshPhysicalNodeMaterial({
      color,
      roughness: reflection ? 0.48 : 0.36,
      metalness: 0,
      clearcoat: reflection ? 0 : 0.65,
      clearcoatRoughness: 0.16,
      transmission: reflection ? 0 : 0.06,
      ior: 1.46,
      flatShading: true,
      transparent: reflection,
      depthWrite: !reflection,
    });
    // Geometry coordinates precede the per-instance translation.
    const base = positionGeometry.y.div(pillarHeight).negate().add(0.5).saturate();
    const baseGlow = nodeColor("#dbf6ff")
      .mul(base.pow(2.5).add(base.pow(32)))
      .mul(reflection ? 0.28 : 0.5);
    const rim = float(1).sub(normalView.dot(positionViewDirection).abs().saturate()).pow(3);
    const top = normalGeometry.y.saturate();
    const fill = nodeColor(color).mul(top.mul(0.42).add(0.08));
    surface.emissiveNode = reflection
      ? baseGlow
      : baseGlow.add(fill).add(nodeColor("#a9d9ec").mul(rim).mul(0.22));
    if (reflection) surface.opacityNode = base.mul(0.22);
    return surface;
  }, [color, pillarHeight, reflection]);
  useLayoutEffect(() => () => material.dispose(), [material]);
  useLayoutEffect(() => {
    focusSettled.current = false;
    invalidate();
  }, [focusTarget, heightLocked, invalidate]);
  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    focusSettled.current = false;
    animation.heights.fill(1);
    target.instanceMatrix.setUsage(
      pointerDeformation ? DynamicDrawUsage : target.instanceMatrix.usage,
    );
    const matrix = new Matrix4();
    cells.forEach(({ x, z }, index) =>
      target.setMatrixAt(index, matrix.makeTranslation(x, pillarHeight / 2, z)),
    );
    target.instanceMatrix.needsUpdate = true;
    target.computeBoundingSphere();
    if (pointerDeformation && target.boundingSphere)
      target.boundingSphere.radius += pillarHeight * (peakHeightScale - 1);
    invalidate();
  }, [animation, cells, pillarHeight, radius, invalidate, pointerDeformation]);

  useEffect(() => {
    if (!pointerDeformation) return;
    let touchId: number | null = null;
    const position = new Vector2();
    const clear = () => {
      pointer.current = null;
      invalidate();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" && event.pointerId !== touchId) return;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      if (
        (event.pointerType !== "touch" && event.buttons !== 0) ||
        !(x >= 0 && x <= 1 && y >= 0 && y <= 1)
      ) {
        clear();
        return;
      }
      pointer.current = position.set(2 * x - 1, 1 - 2 * y);
      invalidate();
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType === "touch" && event.isPrimary) touchId = event.pointerId;
      move(event);
    };
    const end = (event: PointerEvent) => {
      if (event.pointerType === "touch" && event.pointerId !== touchId) return;
      touchId = null;
      if (event.type !== "pointercancel" && event.pointerType !== "touch") move(event);
      else clear();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", clear);
    canvas.addEventListener("lostpointercapture", end);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", clear);
      canvas.removeEventListener("lostpointercapture", end);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      clear();
    };
  }, [canvas, invalidate, pointerDeformation]);

  useFrame(({ camera }, delta) => {
    const target = mesh.current;
    if (!pointerDeformation || !target || (focusTarget ? focusSettled.current : heightLocked))
      return;
    const { heights, matrix, inverse, raycaster, ray, plane, hit } = animation;
    let center = null;
    if (focusTarget) {
      center = target.worldToLocal(focusTarget.getWorldPosition(hit));
    } else if (pointer.current) {
      target.updateWorldMatrix(true, false);
      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointer.current, camera);
      ray.copy(raycaster.ray).applyMatrix4(inverse.copy(target.matrixWorld).invert());
      plane.constant = reflection ? pillarHeight : -pillarHeight;
      center = ray.intersectPlane(plane, hit);
    }
    const blend = 1 - Math.exp(-18 * Math.min(delta, 1 / 30));
    let changed = false;
    let moving = false;
    for (let index = 0; index < cells.length; index++) {
      const { x, z } = cells[index];
      const distance = center ? Math.hypot(x - center.x, z - center.z) * count : deformationRadius;
      const goal = worldMapHeightScale(distance);
      const current = heights[index];
      if (Math.abs(current - goal) < 0.000001) continue;
      const settled = Math.abs(current - goal) < 0.001;
      const next = settled ? goal : current + (goal - current) * blend;
      heights[index] = next;
      matrix.makeScale(1, next, 1).setPosition(x, (pillarHeight * next) / 2, z);
      target.setMatrixAt(index, matrix);
      changed = true;
      moving ||= !settled;
    }
    if (changed) target.instanceMatrix.needsUpdate = true;
    if (focusTarget) focusSettled.current = !moving;
    if (moving) invalidate();
  }, -0.5);
  return (
    <>
      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, cells.length]}
        material={material}
        scale-y={reflection ? -1 : 1}
      >
        <cylinderGeometry args={[radius, radius, pillarHeight, 6]} />
      </instancedMesh>
      {!reflection && landmarks?.length ? (
        <WorldMapRoutes
          cells={cells}
          heights={animation.heights}
          pillarHeight={pillarHeight}
          symbols={landmarks}
          entranceReady={landmarkEntranceReady}
          loading={loading}
        />
      ) : null}
    </>
  );
}
