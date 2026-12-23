import { useThree } from "@react-three/fiber";
import type { Object3D } from "three";
import { VoxcelCloud } from "./VoxcelCloud";
import { WorldMap } from "./WorldMap";
import { WorldMapCameraControls } from "./WorldMapCameraControls";
import {
  WorldMapMarkers,
  type WorldMapMarkerData,
  type WorldMapMarkerFocus,
} from "./WorldMapMarkers";
import { WorldMapTitle } from "./WorldMapMarkerPanel";
import { worldMapSettings as settings } from "./WorldMapSettings";
import { useWorldMapEntrance } from "./UseWorldMapEntrance";
import type { WorldMapAssets } from "./UseWorldMapAssets";
import type { WorldMapLoadingReporter } from "./UseWorldMapLoading";

export function WorldMapScene<T extends WorldMapMarkerData>({
  mask,
  shadow,
  onMarkerClick,
  focusTarget,
  cameraFocusPoint,
  isLoaded,
  loading,
  markers,
  onFocusPointsChange,
  terrainColor,
  cloudColor,
  shadowColor,
}: WorldMapAssets & {
  onMarkerClick: (marker: T) => void;
  markers: readonly T[];
  onFocusPointsChange: (points: ReadonlyMap<WorldMapMarkerData["id"], WorldMapMarkerFocus>) => void;
  terrainColor?: string;
  cloudColor?: string;
  shadowColor?: string;
  focusTarget: Object3D | null;
  cameraFocusPoint: Object3D | null;
  isLoaded: boolean;
  loading: WorldMapLoadingReporter;
}) {
  const { terrain, isEntranceComplete } = useWorldMapEntrance(isLoaded);
  const { width, height } = useThree((state) => state.size);
  const zoom = Math.min(
    width * settings.viewport.widthScale,
    height * settings.viewport.heightScale,
  );
  const mapProps = {
    ...settings.terrain,
    color: terrainColor ?? settings.terrain.color,
    mask,
    focusTarget,
  };
  const { depthScale, ...clouds } = settings.clouds;
  const cloudProps = { ...clouds, depth: (mask.height / mask.width) * depthScale };
  return (
    <>
      <group scale={zoom}>
        <group ref={terrain} scale={settings.entrance.scale}>
          <WorldMap
            {...mapProps}
            landmarks={settings.landmarks}
            landmarkEntranceReady={isEntranceComplete}
            loading={loading}
          />
          {settings.reflection && <WorldMap {...mapProps} reflection />}
          <WorldMapTitle
            text={settings.title}
            entranceReady={isEntranceComplete}
            visible={!focusTarget}
          />
          <VoxcelCloud
            {...cloudProps}
            color={cloudColor ?? cloudProps.color}
            focused={!!focusTarget}
          />
          <WorldMapMarkers
            mask={mask}
            columns={mapProps.columns}
            height={mapProps.height}
            sizeScale={mapProps.sizeScale}
            focusTarget={focusTarget}
            markers={markers}
            onMarkerClick={onMarkerClick}
            onFocusPointsChange={onFocusPointsChange}
          />
          <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0.009]}>
            <planeGeometry args={[1, mask.height / mask.width]} />
            <meshBasicMaterial
              alphaMap={shadow}
              transparent
              opacity={settings.shadow.opacity}
              color={shadowColor ?? settings.shadow.color}
              depthWrite={false}
            />
          </mesh>
        </group>
        {settings.lights.points.map(({ position, intensity, color }) => (
          <pointLight
            key={color}
            position={position}
            intensity={intensity * zoom ** 2}
            color={color}
          />
        ))}
      </group>
      <hemisphereLight args={settings.lights.hemisphere} />
      <directionalLight {...settings.lights.directional} />
      <WorldMapCameraControls
        idleRotation={settings.camera.idleRotation}
        focusZoom={settings.camera.focusZoom}
        initialRotationReady={isEntranceComplete}
        focusTarget={cameraFocusPoint}
        verticalOffset={settings.camera.verticalOffset}
      />
    </>
  );
}
