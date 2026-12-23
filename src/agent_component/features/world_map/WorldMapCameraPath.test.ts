import { MathUtils, Vector3 } from "three";
import { expect, it } from "vitest";
import { planReturnOrbit } from "./WorldMapCameraPath";

const maxSpeed = MathUtils.degToRad(120);
const offsetAt = (degrees: number) =>
  new Vector3().setFromSphericalCoords(1, Math.PI / 3, MathUtils.degToRad(degrees));

it("takes the short route across the azimuth boundary", () => {
  const home = { position: offsetAt(-179), target: new Vector3(), zoom: 1 };
  const plan = planReturnOrbit(offsetAt(179), home, 750, maxSpeed);
  expect(plan.orbit.azimuthDelta).toBeCloseTo(MathUtils.degToRad(2));
  expect(plan.duration).toBe(750);
});

it("lengthens the return when required by the angular speed limit", () => {
  const home = { position: offsetAt(180), target: new Vector3(), zoom: 1 };
  expect(planReturnOrbit(offsetAt(0), home, 750, maxSpeed).duration).toBeCloseTo(2250);
});
