import type { OrthographicCamera } from "three";
import type { CameraProps } from "@react-three/fiber";
import maskUrl from "../../assets/WorldMap.png";
import { worldMapLandmarks } from "./WorldMapLandmarks";

const markers = [
  { id: 111, name: "PointA", description: "Northern observation post", color: "#ff8d75" },
  { id: 112, name: "PointB", description: "Regional communications relay", color: "#67e8f9" },
  { id: 113, name: "PointC", description: "Field survey station", color: "#ffcb70" },
  { id: 114, name: "PointD", description: "Supply depot", color: "#bda6ff" },
];

export const worldMapSettings = {
  maskUrl,
  markers,
  landmarks: worldMapLandmarks,
  title: "SampleText",
  terrain: {
    columns: 72,
    height: 0.019,
    sizeScale: 1.2,
    gap: 0.055,
    color: "#e4f7ff",
    pointerDeformation: true,
  },
  clouds: {
    count: 11,
    depthScale: 1.65,
    altitude: 0.12,
    opacity: 0.35,
    speed: 0.006,
    blockSize: 0.026,
    color: "#f5fcff",
  },
  reflection: true,
  entrance: { scale: 0.09, durationMs: 1600 },
  camera: {
    initial: {
      position: [0, 1228.8, 1664],
      near: 1,
      far: 20000,
      zoom: 1.25,
    } satisfies CameraProps & Partial<Pick<OrthographicCamera, "zoom">>,
    idleRotation: true,
    verticalOffset: 0.08,
    focusZoom: 4,
  },
  viewport: { widthScale: 0.96, heightScale: 2.45 },
  shadow: { blurPx: 12, opacity: 0.68, color: "#102c39" },
  lights: {
    points: [
      {
        position: [-0.21, 0.18, -0.12] as [number, number, number],
        intensity: 0.036,
        color: "#edfbff",
      },
      {
        position: [0.22, 0.15, 0.08] as [number, number, number],
        intensity: 0.026,
        color: "#d3f2ff",
      },
    ],
    hemisphere: ["#e5f5ff", "#304357", 0.85] as [string, string, number],
    directional: { position: [3, 8, -5] as [number, number, number], intensity: 1.85 },
  },
};
