import { Camera, Matrix } from "@babylonjs/core";
import { FIELD_OF_VIEW, distanceFor } from "../../boardSight";

/** How near and deep the pixel board's camera sees, in metres. */
export const NEAREST = 1;
const FARTHEST = 200;
/** How far back a camera with parallel rays stands, in metres: this changes nothing in its picture. */
const STAND_BACK = 90;

/** How the pixel board's camera sees depth. */
export interface PixelLens {
  /** How far from its aim the camera stands for its picture to span this many metres there, top to bottom. */
  distanceFor(metresHigh: number): number;
  /** How many times as many metres an art pixel covers this deep, in metres from the camera, as it does at the aim, `distance` deep. */
  spread(depth: number, distance: number): number;
  /** Whether moving the camera by whole art pixels keeps every still thing in the same ones, so that it moves by no less. */
  readonly holdsStill: boolean;
  /** Has the camera see this many metres at its aim. */
  fit(camera: Camera, wide: number, high: number): void;
  /** GLSL: how deep a point lies, in metres, by the depth buffer's `depth`. */
  readonly depthGlsl: string;
}

/** Parallel rays: a thing keeps its size in art pixels wherever it stands, and moving by whole art pixels leaves the picture steady. */
export const FLAT: PixelLens = {
  distanceFor: () => STAND_BACK,
  spread: () => 1,
  holdsStill: true,
  fit(camera, wide, high) {
    seeing(camera, NEAREST);
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    camera.orthoLeft = -wide / 2;
    camera.orthoRight = wide / 2;
    camera.orthoTop = high / 2;
    camera.orthoBottom = -high / 2;
  },
  depthGlsl: `mix(${glsl(NEAREST)}, ${glsl(FARTHEST)}, depth)`,
};

/** As the smooth 3D look sees, from this many metres on: near things are larger, and move faster past the camera than far ones, so no step of it holds them all still, and it moves evenly. `opening`: how high the picture opens now, in radians. */
export const perspectiveFrom = (nearest: number, opening: () => number = () => FIELD_OF_VIEW): PixelLens => ({
  distanceFor: (metresHigh) => distanceFor(metresHigh, opening()),
  spread: (depth, distance) => Math.max(depth, nearest) / distance,
  holdsStill: false,
  fit(camera, wide, high) {
    seeing(camera, nearest);
    // Worked out here, as Babylon would take the canvas's shape: the picture's is a little wider or higher, being whole art pixels.
    camera.freezeProjectionMatrix(Matrix.PerspectiveFovLH(opening(), wide / high, nearest, FARTHEST, camera.getEngine().isNDCHalfZRange));
  },
  depthGlsl: `${glsl(nearest * FARTHEST)} / (${glsl(FARTHEST)} - depth * ${glsl(FARTHEST - nearest)})`,
});

/** Perspective over a battlefield, where the camera stands well back. */
export const PERSPECTIVE = perspectiveFrom(NEAREST);

/** A number as GLSL writes one that isn't whole. */
function glsl(metres: number): string {
  return metres.toFixed(3);
}

function seeing(camera: Camera, nearest: number): void {
  camera.minZ = nearest;
  camera.maxZ = FARTHEST;
}
