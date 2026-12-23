import { Renderer, StandardNodeLibrary, WebGPUBackend } from "three/webgpu";
import type { WorldMapLoadingReporter } from "./UseWorldMapLoading";

export async function createWorldMapRenderer(
  canvas: HTMLCanvasElement,
  loading: WorldMapLoadingReporter,
) {
  const renderer = new Renderer(new WebGPUBackend({ canvas }), { antialias: true, alpha: true });
  renderer.library = new StandardNodeLibrary();
  renderer.onDeviceLost = () => loading.fail(new Error("The WebGPU device connection was lost."));
  try {
    await renderer.init();
    if (!(renderer.backend instanceof WebGPUBackend)) throw new Error("Unexpected backend");
    loading.complete("renderer");
  } catch {
    loading.fail(new Error("WebGPU is unavailable. Check your browser and GPU settings."));
  }
  return renderer;
}
