import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Quaternion, SRGBColorSpace, type CanvasTexture, type Group } from "three";
import type { WorldMapMarkerData } from "./WorldMapMarkers";
import { drawPanel, drawTitle } from "./WorldMapMarkerPanelMotion";

type TextSurfaceProps = {
  width: number;
  height: number;
  anisotropy?: number;
  entranceReady?: () => boolean;
  draw: (context: CanvasRenderingContext2D, time: number) => boolean;
};

function TextSurface({ width, height, anisotropy = 1, entranceReady, draw }: TextSurfaceProps) {
  const canvas = useMemo(() => {
    const surface = document.createElement("canvas");
    surface.width = width;
    surface.height = height;
    return surface;
  }, [width, height]);
  const texture = useRef<CanvasTexture>(null);
  const start = useRef<number | null>(null);
  const finished = useRef(false);
  useFrame(({ invalidate }) => {
    if (finished.current || !texture.current) return;
    if (start.current === null && entranceReady && !entranceReady()) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const now = performance.now();
    start.current ??= now;
    context.clearRect(0, 0, width, height);
    finished.current = draw(context, now - start.current);
    texture.current.needsUpdate = true;
    if (!finished.current) invalidate();
  });
  return (
    <meshBasicMaterial transparent depthTest={false} depthWrite={false} toneMapped={false}>
      <canvasTexture
        ref={texture}
        attach="map"
        args={[canvas]}
        colorSpace={SRGBColorSpace}
        anisotropy={anisotropy}
      />
    </meshBasicMaterial>
  );
}

export function WorldMapMarkerPanel({ marker }: { marker: WorldMapMarkerData }) {
  const panel = useRef<Group>(null);
  const cameraOrientation = useMemo(() => new Quaternion(), []);
  useFrame(({ camera }) => {
    if (!panel.current?.parent) return;
    camera.getWorldQuaternion(cameraOrientation);
    panel.current.parent.getWorldQuaternion(panel.current.quaternion);
    panel.current.quaternion.invert().multiply(cameraOrientation);
  });
  return (
    <group ref={panel}>
      <mesh position={[0.08, 0.024, 0]} renderOrder={30}>
        <planeGeometry args={[0.132, 0.037125]} />
        <TextSurface
          key={JSON.stringify([marker.id, marker.name, marker.description, marker.panelMotion])}
          width={1024}
          height={288}
          draw={(ctx, time) => drawPanel(ctx, marker, time)}
        />
      </mesh>
    </group>
  );
}

export function WorldMapTitle({
  text,
  entranceReady,
  visible = true,
}: {
  text: string;
  entranceReady?: () => boolean;
  visible?: boolean;
}) {
  if (!text) return null;
  return (
    <mesh
      position-y={0.08}
      rotation-x={-Math.PI / 2}
      renderOrder={7}
      visible={visible}
      raycast={() => {}}
    >
      <planeGeometry args={[0.42, 0.105]} />
      <TextSurface
        key={text}
        width={1280}
        height={320}
        anisotropy={16}
        entranceReady={entranceReady}
        draw={(ctx, time) => drawTitle(ctx, text, time)}
      />
    </mesh>
  );
}
