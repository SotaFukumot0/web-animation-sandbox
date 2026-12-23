import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Mesh } from "three";
import { cloudVisibility, voxcelCloudLayout } from "./VoxcelCloudLayout";

type VoxcelCloudProps = {
  depth: number;
  focused?: boolean;
  count?: number;
  altitude?: number;
  blockSize?: number;
  speed?: number;
  opacity?: number;
  color?: string;
};

export function VoxcelCloud({
  depth,
  focused = false,
  count = 7,
  altitude = 0.12,
  blockSize = 0.026,
  speed = 0.006,
  opacity = 0.35,
  color = "#f5fcff",
}: VoxcelCloudProps) {
  const clouds = useMemo(() => voxcelCloudLayout(count, depth), [count, depth]);
  const meshes = useRef<(Mesh | null)[]>([]);
  const fade = useRef(focused ? 0 : 1);
  useFrame(({ invalidate }, delta) => {
    fade.current = MathUtils.clamp(fade.current + ((focused ? -1 : 1) * delta) / 0.4, 0, 1);
    const alpha = opacity * MathUtils.smoothstep(fade.current, 0, 1);
    for (let i = 0; i < clouds.length; i++) {
      const mesh = meshes.current[i];
      if (!mesh || Array.isArray(mesh.material)) continue;
      const pos = mesh.position;
      pos.x =
        MathUtils.euclideanModulo(pos.x + speed * clouds[i].speedScale * delta + 0.64, 1.28) - 0.64;
      mesh.material.opacity = alpha * cloudVisibility(pos.x, pos.z, depth);
      mesh.visible = mesh.material.opacity > 0;
    }
    if (fade.current !== (focused ? 0 : 1) || (speed && alpha)) invalidate();
  });
  return clouds.map(({ x, z, positions, colors, indices }, i) => (
    <mesh
      key={i}
      ref={(mesh) => {
        meshes.current[i] = mesh;
      }}
      position={[x, altitude, z]}
      scale={blockSize}
      renderOrder={8}
      raycast={() => {}}
    >
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        <bufferAttribute attach="index" args={[indices, 1]} />
      </bufferGeometry>
      <meshBasicMaterial
        vertexColors
        color={color}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  ));
}
