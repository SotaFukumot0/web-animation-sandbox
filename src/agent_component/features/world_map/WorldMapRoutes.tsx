import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { WorldMapLoadingReporter } from "./UseWorldMapLoading";
import {
  Matrix4,
  SRGBColorSpace,
  Sprite,
  TextureLoader,
  type Mesh,
  type Group,
  type InstancedMesh,
  type BufferAttribute,
} from "three";
import { Line2NodeMaterial } from "three/webgpu";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { LineSegments2 } from "three/addons/lines/webgpu/LineSegments2.js";

import { layoutWorldMapRoutes, type Cell, type WorldMapLandmark } from "./WorldMapRouteLayout";

export type { WorldMapLandmark } from "./WorldMapRouteLayout";

const iconElevation = 0.0145;
const iconEntranceDuration = 750;
const iconEntranceHeight = 0.035;
const ringWidth = 0.0014;
const innerRingRadius = 0.01985 * 3;
const dashedRadius = 0.026 * 3;
function createDashedCircle(radius: number, width: number) {
  return new Float32Array(
    Array.from({ length: 18 }, (_, dash) => {
      const start = (dash * 2 * Math.PI) / 18;
      const step = (0.6 * 2 * Math.PI) / (18 * 3);
      const vertex = (angle: number, radius: number) => [
        Math.cos(angle) * radius,
        0,
        Math.sin(angle) * radius,
      ];
      return Array.from({ length: 3 }, (_, segment) => {
        const from = start + segment * step;
        const to = from + step;
        const innerStart = vertex(from, radius - width / 2);
        const innerEnd = vertex(to, radius - width / 2);
        const outerStart = vertex(from, radius + width / 2);
        const outerEnd = vertex(to, radius + width / 2);
        return [...innerStart, ...innerEnd, ...outerStart, ...innerEnd, ...outerEnd, ...outerStart];
      }).flat();
    }).flat(),
  );
}

function RotatingLandmarkRings({
  cell,
  heights,
  pillarHeight,
  scale = 1,
}: {
  cell: Cell & { index: number };
  heights: Float32Array;
  pillarHeight: number;
  scale?: number;
}) {
  const rings = useRef<Group>(null);
  const ringScale = Number.isFinite(scale) ? Math.max(1, scale) : 1;
  const width = ringWidth / ringScale;
  const inside = innerRingRadius * ringScale;
  const outside = 0.093 * ringScale;
  const dashedCircle = useMemo(
    () => createDashedCircle(dashedRadius * ringScale, width),
    [ringScale, width],
  );
  const dashes = useRef<Mesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useFrame((_, delta) => {
    if (!rings.current) return;
    rings.current.position.y = heights[cell.index] * pillarHeight + 0.001;
    const angle = Math.min(delta, 1 / 30) * (0.55 / ringScale);
    rings.current.rotation.y += angle;
    if (dashes.current) dashes.current.rotation.y -= angle * 2;
    invalidate();
  });
  return (
    <group ref={rings} position={[cell.x, pillarHeight + 0.001, cell.z]}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={10}>
        <ringGeometry args={[inside - width / 2, inside + width / 2, 64, 1, 0, Math.PI * 1.8]} />
        <meshBasicMaterial
          color="#222"
          transparent
          opacity={0.65 / ringScale}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={dashes} renderOrder={10}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dashedCircle, 3]} />
        </bufferGeometry>
        <meshBasicMaterial
          color="#333"
          transparent
          opacity={0.55 / ringScale}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} renderOrder={10}>
        <ringGeometry
          args={[outside - width / 2, outside + width / 2, 64, 1, Math.PI / 3, Math.PI * 1.4]}
        />
        <meshBasicMaterial
          color="#222"
          transparent
          opacity={0.55 / ringScale}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function WorldMapRoutes({
  cells,
  heights,
  pillarHeight,
  symbols,
  entranceReady,
  loading,
}: {
  cells: Cell[];
  heights: Float32Array;
  pillarHeight: number;
  symbols: readonly WorldMapLandmark[];
  entranceReady?: () => boolean;
  loading?: WorldMapLoadingReporter;
}) {
  const { points, routes } = useMemo(() => layoutWorldMapRoutes(cells, symbols), [cells, symbols]);
  const rings = useRef<InstancedMesh>(null);
  const icons = useRef<Group>(null);
  const entranceStart = useRef<number | null>(null);
  const lines = useRef<BufferAttribute>(null);
  const matrix = useMemo(() => new Matrix4(), []);
  const buffers = useMemo(
    () => ({
      vertices: new Float32Array(points.length * 6),
      elevations: new Float64Array(points.length).fill(NaN),
    }),
    [points],
  );
  const routeBatches = useMemo(
    () =>
      symbols.flatMap(({ route }, symbol) => {
        const edges = routes.filter(([from]) => points[from].symbol === symbol);
        if (!edges.length) return [];
        const geometry = new LineSegmentsGeometry().setPositions(
          new Float32Array(edges.length * 6),
        );
        const dashed = !!route && route.dashSize > 0 && route.gapSize > 0;
        const material = new Line2NodeMaterial({
          color: "#333",
          linewidth: 1.5,
          worldUnits: false,
          transparent: true,
          opacity: 0.5,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          dashed,
          ...route,
        });
        const line = new LineSegments2(geometry, material);
        line.renderOrder = 9;
        line.frustumCulled = false;
        if (dashed) line.computeLineDistances();
        return [{ edges, line }];
      }),
    [points, routes, symbols],
  );
  useEffect(
    () => () =>
      routeBatches.forEach(({ line }) => {
        line.geometry.dispose();
        line.material.dispose();
      }),
    [routeBatches],
  );
  const invalidate = useThree((state) => state.invalidate);
  const { textures, textureResults } = useMemo(() => {
    const loader = new TextureLoader();
    const requests = symbols.map(({ url }) => {
      let finish: (success: boolean) => void = () => {};
      const result = new Promise<boolean>((resolve) => {
        finish = resolve;
      });
      const texture = loader.load(
        url,
        () => {
          finish(true);
          invalidate();
        },
        () => finish(false),
      );
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 16;
      return { texture, result };
    });
    return {
      textures: requests.map(({ texture }) => texture),
      textureResults: Promise.all(requests.map(({ result }) => result)),
    };
  }, [symbols, invalidate]);
  useEffect(() => {
    if (!loading) return;
    let active = true;
    void textureResults.then((results) => {
      if (!active) return;
      if (results.every(Boolean)) loading.complete("scene");
      else loading.fail(new Error("Could not load a landmark icon."));
    });
    return () => {
      active = false;
    };
  }, [loading, textureResults]);
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures]);

  useFrame(() => {
    if (!rings.current || !icons.current || !lines.current) return;
    const now = performance.now();
    if (entranceReady?.()) entranceStart.current ??= now;
    let progress = 1;
    if (entranceReady) {
      progress =
        entranceStart.current === null
          ? 0
          : Math.min((now - entranceStart.current) / iconEntranceDuration, 1);
    }
    const remaining = (1 - progress) ** 3;
    const blink = 1 - (1 - progress) * 0.85 * Math.sin(progress * Math.PI * 3) ** 2;
    if (progress < 1) invalidate();
    let changed = false;
    for (let i = 0; i < points.length; i++) {
      const { x, z, index } = points[i];
      const y = heights[index] * pillarHeight + 0.0004;
      const icon = icons.current.children[i];
      if (icon instanceof Sprite) {
        icon.position.set(x, y + iconElevation + iconEntranceHeight * remaining, z);
        icon.material.opacity = (1 - remaining) * blink;
      }
      if (buffers.elevations[i] === y) continue;
      buffers.elevations[i] = y;
      rings.current.setMatrixAt(i, matrix.makeRotationX(-Math.PI / 2).setPosition(x, y, z));
      lines.current.setXYZ(i * 2, x, y, z);
      lines.current.setXYZ(i * 2 + 1, x, y + iconElevation * 0.5, z);
      changed = true;
    }
    if (!changed) return;
    for (const { edges, line } of routeBatches) {
      const start = line.geometry.getAttribute("instanceStart");
      const end = line.geometry.getAttribute("instanceEnd");
      const distanceEnd = line.geometry.getAttribute("instanceDistanceEnd");
      edges.forEach(([from, to], index) => {
        const a = points[from];
        const b = points[to];
        const ay = buffers.elevations[from];
        const by = buffers.elevations[to];
        start.setXYZ(index, a.x, ay, a.z);
        end.setXYZ(index, b.x, by, b.z);
        distanceEnd?.setX(index, Math.hypot(b.x - a.x, by - ay, b.z - a.z));
      });
      start.needsUpdate = true;
      end.needsUpdate = true;
      if (distanceEnd) distanceEnd.needsUpdate = true;
    }
    rings.current.instanceMatrix.needsUpdate = true;
    lines.current.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={rings}
        args={[undefined, undefined, points.length]}
        frustumCulled={false}
        renderOrder={10}
      >
        <ringGeometry args={[0.005, 0.006, 32]} />
        <meshBasicMaterial
          color="#333"
          transparent
          opacity={0.5}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
      <lineSegments frustumCulled={false} renderOrder={11}>
        <bufferGeometry>
          <bufferAttribute ref={lines} attach="attributes-position" args={[buffers.vertices, 3]} />
        </bufferGeometry>
        <lineBasicMaterial
          color="#333"
          transparent
          opacity={0.5}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
      {routeBatches.map(({ line }) => (
        <primitive key={line.uuid} object={line} />
      ))}
      {points
        .filter(({ symbol }) => symbols[symbol].rotatingRings)
        .map((cell) => (
          <RotatingLandmarkRings
            key={cell.index}
            cell={cell}
            heights={heights}
            pillarHeight={pillarHeight}
            scale={symbols[cell.symbol].rotatingRingScale}
          />
        ))}
      <group ref={icons}>
        {points.map(({ index, symbol }) => (
          <sprite key={index} scale={[0.019, 0.019, 1]} renderOrder={12}>
            <spriteMaterial
              map={textures[symbol]}
              transparent
              opacity={entranceReady ? 0 : 1}
              depthTest={false}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
    </>
  );
}
