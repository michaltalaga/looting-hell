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
  /** Has the camera see this many metres at its aim. */
  fit(camera: Camera, wide: number, high: number): void;
  /** GLSL: how deep a point lies, in metres, by the depth buffer's `depth`. */
  readonly depthGlsl: string;
}

/** Parallel rays: a thing keeps its size in art pixels wherever it stands, and moving by whole art pixels leaves the picture steady. */
export const FLAT: PixelLens = {
  distanceFor: () => STAND_BACK,
  spread: () => 1,
  fit(camera, wide, high) {
    seeing(camera);
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    camera.orthoLeft = -wide / 2;
    camera.orthoRight = wide / 2;
    camera.orthoTop = high / 2;
    camera.orthoBottom = -high / 2;
  },
  depthGlsl: `mix(${NEAREST.toFixed(1)}, ${FARTHEST.toFixed(1)}, depth)`,
};

/** As the smooth 3D look sees: near things are larger. Only what lies as deep as the aim keeps its art pixels while the camera moves. */
export const PERSPECTIVE: PixelLens = {
  distanceFor,
  spread: (depth, distance) => Math.max(depth, NEAREST) / distance,
  fit(camera, wide, high) {
    seeing(camera);
    // Worked out here, as Babylon would take the canvas's shape: the picture's is a little wider or higher, being whole art pixels.
    camera.freezeProjectionMatrix(Matrix.PerspectiveFovLH(FIELD_OF_VIEW, wide / high, NEAREST, FARTHEST, camera.getEngine().isNDCHalfZRange));
  },
  depthGlsl: `${(NEAREST * FARTHEST).toFixed(1)} / (${FARTHEST.toFixed(1)} - depth * ${(FARTHEST - NEAREST).toFixed(1)})`,
};

function seeing(camera: Camera): void {
  camera.minZ = NEAREST;
  camera.maxZ = FARTHEST;
}
