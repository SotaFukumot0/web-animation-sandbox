import { OrthographicCamera, Spherical, Vector3, type Object3D } from "three";

type CameraPose = { position: Vector3; target: Vector3; zoom: number };

export function planReturnOrbit(
  offset: Vector3,
  home: CameraPose,
  minimumMs: number,
  maxSpeed: number,
) {
  const from = new Spherical().setFromVector3(offset);
  const to = new Spherical().setFromVector3(home.position.clone().sub(home.target));
  const angle = to.theta - from.theta;
  const azimuthDelta = Math.atan2(Math.sin(angle), Math.cos(angle));
  const angularDistance = Math.hypot(azimuthDelta, to.phi - from.phi);
  // Smoothstep's peak slope is 1.5. Allow more time for larger turns.
  const duration = Math.max(minimumMs, (1500 * angularDistance) / maxSpeed);
  return { duration, orbit: { from, to, azimuthDelta } };
}

export function projectReturnAnchor(
  camera: OrthographicCamera,
  previous: Object3D,
  home: CameraPose,
  verticalOffset: number,
) {
  const anchor = previous.getWorldPosition(new Vector3());
  const overview = camera.clone();
  overview.position.copy(home.position);
  overview.lookAt(home.target);
  overview.zoom = home.zoom;
  const view = overview.view;
  if (verticalOffset && view?.enabled) {
    overview.setViewOffset(
      view.fullWidth,
      view.fullHeight,
      0,
      -view.fullHeight * verticalOffset,
      view.fullWidth,
      view.fullHeight,
    );
  } else {
    overview.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  overview.updateMatrixWorld();
  return { anchor, start: anchor.clone().project(camera), end: anchor.clone().project(overview) };
}
