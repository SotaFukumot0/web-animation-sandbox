import { useEffect, useState } from "react";
import { CanvasTexture } from "three/webgpu";
import { worldMapSettings as settings } from "./WorldMapSettings";
import type { WorldMapLoadingReporter } from "./UseWorldMapLoading";

async function loadWorldMap() {
  const image = new Image();
  image.src = settings.maskUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable.");
  context.drawImage(image, 0, 0);
  const mask = context.getImageData(0, 0, canvas.width, canvas.height);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.filter = `blur(${settings.shadow.blurPx}px)`;
  context.drawImage(image, 0, 0);
  return { mask, shadow: new CanvasTexture(canvas) };
}

export type WorldMapAssets = Awaited<ReturnType<typeof loadWorldMap>>;

export function useWorldMapAssets(loading: WorldMapLoadingReporter) {
  const [map, setMap] = useState<WorldMapAssets>();
  useEffect(() => {
    let active = true;
    const loaded = loadWorldMap();
    loaded.then(
      (result) => {
        if (active) {
          setMap(result);
          loading.complete("map");
        }
      },
      () => {
        if (active) loading.fail(new Error("Could not load the map image."));
      },
    );
    return () => {
      active = false;
      void loaded.then(
        (result) => result.shadow.dispose(),
        () => {},
      );
    };
  }, [loading]);
  return map;
}
