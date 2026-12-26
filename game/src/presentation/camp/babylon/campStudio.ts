import { Scene, Vector3 } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import type { StudioCanvasFactory } from "../../battle/babylon/studioCanvas";
import type { PictureSize } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import type { CampLook, Likeness } from "../road/campLook";
import { POSES } from "../road/poses";
import { CampBand } from "./campBand";
import type { StudioArt } from "./studioArt";
import { until } from "./until";

/** Which way of taking pictures this is. Raise it whenever the same models would come out looking different, so that those made ahead (`tools/campPictures/`) are made again. */
export const STUDIO_RECIPE = 5;

/** How a fighter's picture is taken: its usual size in points, how much of the world is in it from top to bottom, in metres, from how far, and how far down the camera looks, in radians. Head to toe, which is what a place shows of them at least; everybody at one scale, so a brute is seen to be bigger. */
const SHOT = { width: 360, height: 640, metres: 2, away: 9, down: 0.06 } as const;
/** A picture made for any place is this many times as high as that, so that a halberd is whole in it: a place shows as much of the weapon as it has room for. */
const WITH_WEAPON = 1.25;
/** How much floor shows before a fighter's feet, in metres. */
const FLOOR = 0.12;
/** Whoever has their picture taken stands alone, so any name does. */
const SITTER = "sitter";
/** The way a fighter is turned to the camera, in degrees. */
const TURNED = -26;

/** Takes pictures of the band's figures against nothing at all, on a stage nobody sees, in the style of its art. */
export class CampStudio implements PictureTaker {
  private readonly makeCanvas: StudioCanvasFactory;
  private readonly readModel: ReadModel;
  private readonly art: StudioArt;

  constructor(makeCanvas: StudioCanvasFactory, readModel: ReadModel, art: StudioArt) {
    this.makeCanvas = makeCanvas;
    this.readModel = readModel;
    this.art = art;
  }

  async fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureSize | null): Promise<string | null> {
    const figure = look.figureOf(fighter);
    if (!figure) return null;
    const { width, height, away, down } = SHOT;
    const size = this.art.sizeFor({ width, height: height * WITH_WEAPON }, room);
    const { engine, picture } = this.makeCanvas(size.width, size.height);
    const scene = new Scene(engine);
    try {
      const drawing = this.art.on(scene);
      const band = new CampBand(scene, new ModelLibrary(scene, this.readModel), drawing);
      // Held at its start, or the picture would show whatever it does by the way.
      const pose = { ...POSES[wounded ? "crouch" : "stand"], at: 0 };
      band.show([{ id: SITTER, figure, pose, x: 0, z: 0, turn: TURNED, height: 0 }]);
      await until(() => {
        band.update(0);
        return !band.loading;
      });
      band.update(0);
      // A place taller than a fighter shows more of what is over them.
      const taller = Math.max(1, size.height / size.width / (height / width));
      const metres = SHOT.metres * this.art.headroom * taller;
      const eye = new Vector3(0, metres / 2 - FLOOR + away * Math.sin(down), -away * Math.cos(down));
      drawing.look({ eye, yaw: 0, pitch: down, ahead: away }, 2 * Math.atan(metres / 2 / away));
      await drawing.draw(band);
      return picture();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  }
}
