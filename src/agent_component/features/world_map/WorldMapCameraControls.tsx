import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, OrthographicCamera, Spherical, Vector3, type Object3D } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { planReturnOrbit, projectReturnAnchor } from "./WorldMapCameraPath";

const zoomDuration = 750;
const maxReturnAngularSpeed = MathUtils.degToRad(120);

export function WorldMapCameraControls({
  idleRotation = false,
  initialRotationReady,
  focusTarget = null,
  focusZoom = 4,
  verticalOffset = 0,
}: {
  idleRotation?: boolean;
  initialRotationReady?: () => boolean;
  focusTarget?: Object3D | null;
  focusZoom?: number;
  verticalOffset?: number;
}) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const orbit = useRef<OrbitControls | null>(null);
  const rotationStart = useRef<number | null>(null);
  const waitingForEntrance = useRef(false);
  const initial = useRef<{ position: Vector3; target: Vector3; zoom: number } | null>(null);
  const idle = useRef<{ pause: () => void; schedule: () => void } | null>(null);
  const transition = useRef<{
    start: number;
    duration: number;
    position: Vector3;
    target: Vector3;
    offset: Vector3;
    zoom: number;
    framing: number;
    returnPath?: { anchor: Vector3; start: Vector3; end: Vector3 };
    returnOrbit?: { from: Spherical; to: Spherical; azimuthDelta: number };
  } | null>(null);
  const previousFocus = useRef<Object3D | null>(null);
  const lastTarget = useRef(new Vector3());
  const worldTarget = useRef(new Vector3());
  const cameraDestination = useRef(new Vector3());
  const framing = useRef(1);
  const size = useThree((state) => state.size);

  const updateFraming = () => {
    if (verticalOffset && camera instanceof OrthographicCamera && size.width && size.height) {
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        -size.height * verticalOffset * framing.current,
        size.width,
        size.height,
      );
    } else {
      camera.updateProjectionMatrix();
    }
  };

  useEffect(() => {
    const controls = new OrbitControls(camera, canvas);
    orbit.current = controls;
    controls.enablePan = false;
    controls.enableZoom = false;
    // Keep the camera above the map throughout the orbit.
    controls.minPolarAngle = Math.PI / 12;
    controls.maxPolarAngle = (Math.PI * 5) / 12;
    const render = () => invalidate();
    let timer: number | undefined;
    const pause = () => {
      window.clearTimeout(timer);
      rotationStart.current = null;
      waitingForEntrance.current = false;
    };
    const schedule = () => {
      pause();
      if (idleRotation) {
        timer = window.setTimeout(() => {
          rotationStart.current = performance.now();
          invalidate();
        }, 500);
      }
    };
    controls.addEventListener("change", render);
    controls.addEventListener("start", pause);
    controls.addEventListener("end", schedule);
    controls.update();
    initial.current = {
      position: camera.position.clone(),
      target: controls.target.clone(),
      zoom: camera.zoom,
    };
    lastTarget.current.copy(controls.target);
    idle.current = { pause, schedule };
    invalidate();
    if (idleRotation && initialRotationReady) waitingForEntrance.current = true;
    else schedule();

    return () => {
      pause();
      orbit.current = null;
      idle.current = null;
      controls.removeEventListener("change", render);
      controls.removeEventListener("start", pause);
      controls.removeEventListener("end", schedule);
      controls.dispose();
    };
  }, [camera, canvas, idleRotation, initialRotationReady, invalidate]);

  useEffect(() => {
    const controls = orbit.current;
    const home = initial.current;
    const previous = previousFocus.current;
    if (!controls || !home || focusTarget === previous) return;
    previousFocus.current = focusTarget;
    const offset = camera.position.clone().sub(controls.target);
    const returnPlan = !focusTarget
      ? planReturnOrbit(offset, home, zoomDuration, maxReturnAngularSpeed)
      : undefined;
    const returnPath =
      !focusTarget && previous && camera instanceof OrthographicCamera
        ? projectReturnAnchor(camera, previous, home, verticalOffset)
        : undefined;
    transition.current = {
      start: performance.now(),
      duration: returnPlan?.duration ?? zoomDuration,
      position: camera.position.clone(),
      target: controls.target.clone(),
      offset,
      zoom: camera.zoom,
      framing: framing.current,
      returnPath,
      returnOrbit: returnPlan?.orbit,
    };
    idle.current?.pause();
    controls.enabled = false;
    invalidate();
  }, [camera, focusTarget, invalidate, verticalOffset]);

  useFrame((_, delta) => {
    const controls = orbit.current;
    const home = initial.current;
    if (!controls || !home) return;
    const motion = transition.current;
    if (focusTarget) focusTarget.getWorldPosition(worldTarget.current);
    if (motion) {
      const elapsed = performance.now() - motion.start;
      const progress = Math.min(elapsed / motion.duration, 1);
      const eased = MathUtils.smoothstep(progress, 0, 1);
      const zoomProgress = MathUtils.smoothstep(elapsed, 0, zoomDuration);
      const target = focusTarget ? worldTarget.current : home.target;
      const position = focusTarget
        ? cameraDestination.current.copy(target).add(motion.offset)
        : home.position;
      camera.zoom = MathUtils.lerp(
        motion.zoom,
        focusTarget ? home.zoom * focusZoom : home.zoom,
        zoomProgress,
      );
      // Orthographic zoom magnifies the remaining screen-space offset.
      const travel =
        focusTarget && camera instanceof OrthographicCamera
          ? 1 - ((1 - eased) * motion.zoom) / camera.zoom
          : eased;
      controls.target.lerpVectors(motion.target, target, travel);
      if (motion.returnOrbit && progress < 1) {
        const { from, to, azimuthDelta } = motion.returnOrbit;
        camera.position
          .setFromSphericalCoords(
            MathUtils.lerp(from.radius, to.radius, eased),
            MathUtils.lerp(from.phi, to.phi, eased),
            from.theta + azimuthDelta * eased,
          )
          .add(controls.target);
      } else {
        camera.position.lerpVectors(motion.position, position, travel);
      }
      framing.current = MathUtils.lerp(motion.framing, focusTarget ? 0 : 1, eased);
      updateFraming();
      controls.update();
      if (motion.returnPath && progress < 1) {
        // Keep the marker on its screen-space line while the overview angle returns.
        const { anchor, start, end } = motion.returnPath;
        camera.updateMatrixWorld();
        const depth = worldTarget.current.copy(anchor).project(camera).z;
        const translation = cameraDestination.current
          .lerpVectors(start, end, eased)
          .setZ(depth)
          .unproject(camera)
          .multiplyScalar(-1)
          .add(anchor);
        camera.position.add(translation);
        controls.target.add(translation);
        controls.update();
      }
      lastTarget.current.copy(controls.target);
      if (progress === 1) {
        transition.current = null;
        controls.enabled = true;
        idle.current?.schedule();
      }
      invalidate();
      return;
    }
    if (focusTarget && !lastTarget.current.equals(worldTarget.current)) {
      camera.position.add(
        cameraDestination.current.subVectors(worldTarget.current, lastTarget.current),
      );
      controls.target.copy(worldTarget.current);
      lastTarget.current.copy(worldTarget.current);
      controls.update();
    }
    if (
      verticalOffset &&
      camera instanceof OrthographicCamera &&
      (!camera.view?.enabled ||
        camera.view.fullWidth !== size.width ||
        camera.view.fullHeight !== size.height)
    ) {
      updateFraming();
    }
    if (waitingForEntrance.current && initialRotationReady?.()) {
      waitingForEntrance.current = false;
      rotationStart.current = performance.now();
    }
    if (rotationStart.current === null) return;
    const elapsed = (performance.now() - rotationStart.current) / 1000;
    const progress = Math.min(elapsed / 1.2, 1);
    const speedRatio = MathUtils.smoothstep(progress, 0, 1);
    controls.rotateLeft((Math.PI / 36) * speedRatio * Math.min(delta, elapsed, 1 / 30));
    invalidate();
  }, -1);

  return null;
}
