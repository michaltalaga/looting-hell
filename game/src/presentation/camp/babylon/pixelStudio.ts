import { NOTHING_BEYOND } from "../../battle/babylon/pixel/pixelBeyond";
import type { PixelView } from "../../battle/babylon/pixel/pixelCanvas";
import { PixelCanvas } from "../../battle/babylon/pixel/pixelCanvas";
import { faceInPose } from "../../battle/babylon/pixel/pixelFace";
import { NEAREST, perspectiveFrom } from "../../battle/babylon/pixel/pixelLens";
import { sunFor } from "../../battle/babylon/pixel/pixelLight";
import type { PictureSize } from "../../ui/piece";
import { pixelDress } from "./pixelDress";
import type { StudioArt } from "./studioArt";
import { sceneReady, until } from "./until";

/** A picture has at least this many pixels from top to bottom: in a room too low for that its pixels are finer than the camp's, or nobody could tell what it shows. */
const LEAST_ROWS = 32;
/** Figures sculpted for pixel art have larger heads and hats: the tallest stands a tenth higher than in ordinary 3D. */
const HEADROOM = 1.1;

/** Pictures in pixel art, each made for the room it goes in, so that its pixels are this many page pixels wide there, like the camp's. */
export const pixelStudio = (pixelSize: number): StudioArt => {
  /** The picture's points to an art pixel, for a picture this many points high. */
  const pixelIn = (height: number) => Math.max(1, Math.min(Math.round(pixelSize * window.devicePixelRatio), Math.floor(height / LEAST_ROWS)));
  return {
    headroom: HEADROOM,
    sizeFor(usual, room) {
      const [width, height] = [(room ?? usual).width, (room ?? usual).height].map((pagePixels) => pagePixels * window.devicePixelRatio) as [number, number];
      return { width: inWhole(width, pixelIn(height)), height: inWhole(height, pixelIn(height)) };
    },
    on(scene) {
      let opening = 0;
      const view: PixelView = {
        get pixelSize() {
          return pixelIn(scene.getEngine().getRenderHeight());
        },
        lens: perspectiveFrom(NEAREST, () => opening),
      };
      const canvas = new PixelCanvas(scene, view, NOTHING_BEYOND, sunFor(0));
      return {
        ...pixelDress(canvas),
        look(from, wide) {
          opening = wide;
          canvas.lookFrom(from, wide);
        },
        async draw({ poses, meshes }) {
          canvas.eyes.draw(poses.flatMap((pose) => faceInPose(pose) ?? []), canvas.camera);
          canvas.list([...meshes, ...canvas.eyes.drawn], [], true);
          await sceneReady(scene);
          await until(() => canvas.isReady);
          canvas.render();
        },
      };
    },
  };
};

/** As much of a length as whole pixels fill, but one at least. */
const inWhole = (points: number, pixel: number): PictureSize["width"] => Math.max(1, Math.floor(points / pixel)) * pixel;
