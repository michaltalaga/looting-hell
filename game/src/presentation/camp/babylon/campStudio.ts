import { Scene, Vector3 } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import type { StudioCanvasFactory } from "../../battle/babylon/studioCanvas";
import { modelOfBuilding } from "../campScene";
import type { PictureSize } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import type { CampLook } from "../road/campLook";
import { POSES } from "../road/poses";
import { CampBand } from "./campBand";
import { CampModels } from "./campModels";
import type { StudioArt } from "./studioArt";
import { until } from "./until";

/** Which way of taking pictures this is. Raise it whenever the same models would come out looking different, so that those made ahead (`tools/campPictures/`) are made again. */
export const STUDIO_RECIPE = 2;

/** How a kind of picture is taken: its usual size in points, how much of the world is in it from top to bottom, in metres, from how far, and how far down the camera looks, in radians. */
interface Shot extends PictureSize {
  readonly metres: number;
  readonly away: number;
  readonly down: number;
}

/** A fighter head to toe, which is what a place shows of them at least; everybody at one scale, so a brute is seen to be bigger. */
const FIGHTER: Shot = { width: 360, height: 640, metres: 2, away: 9, down: 0.06 };
/** A picture made for any place is this many times as high as that, so that a halberd is whole in it: a place shows as much of the weapon as it has room for. */
const WITH_WEAPON = 1.25;
/** A building, as large as its picture lets it be: its metres are found from its model. */
const BUILDING: Shot = { width: 480, height: 340, metres: 0, away: 30, down: 0.3 };
/** How much floor shows before a fighter's feet, in metres. */
const FLOOR = 0.12;
/** How much wider and higher a picture is than the building in it. */
const MARGIN = 1.08;
/** The way a fighter and a building are turned to the camera, in degrees. */
const TURNED = { fighter: -26, building: 24 } as const;

/** Takes pictures of the camp's models against nothing at all, on a stage nobody sees, in the style of its art. */
export class CampStudio implements PictureTaker {
  private readonly makeCanvas: StudioCanvasFactory;
  private readonly readModel: ReadModel;
  private readonly art: StudioArt;

  constructor(makeCanvas: StudioCanvasFactory, readModel: ReadModel, art: StudioArt) {
    this.makeCanvas = makeCanvas;
    this.readModel = readModel;
    this.art = art;
  }

  fighter(look: CampLook, recruitId: string, wounded: boolean, room: PictureSize | null): Promise<string | null> {
    const figure = look.figureOf(recruitId);
    if (!figure) return Promise.resolve(null);
    return this.take({ ...FIGHTER, height: FIGHTER.height * WITH_WEAPON }, room, async ({ band, size, aim }) => {
      band.show([{ id: recruitId, figure, pose: POSES[wounded ? "crouch" : "stand"], x: 0, z: 0, turn: TURNED.fighter, height: 0 }]);
      await until(() => {
        band.update(0);
        return !band.loading;
      });
      band.update(0);
      // A place taller than a fighter shows more of what is over them.
      const taller = Math.max(1, size.height / size.width / (FIGHTER.height / FIGHTER.width));
      const metres = FIGHTER.metres * this.art.headroom * taller;
      aim(new Vector3(0, metres / 2 - FLOOR, 0), metres);
    });
  }

  building(look: CampLook, building: Parameters<PictureTaker["building"]>[1], room: PictureSize | null): Promise<string | null> {
    return this.take(BUILDING, room, async ({ models, size, aim }) => {
      models.place("building", { x: 0, z: 0, turn: TURNED.building, height: 0, model: modelOfBuilding(look, building) });
      await until(() => !models.loading);
      const { min, max } = models.boundsOf("building") ?? { min: Vector3.Zero(), max: Vector3.One() };
      const wide = Math.hypot(max.x - min.x, (max.z - min.z) * Math.sin(BUILDING.down)) * (size.height / size.width);
      const high = max.y - min.y + (max.z - min.z) * Math.sin(BUILDING.down);
      aim(min.add(max).scale(0.5), Math.max(wide, high) * MARGIN);
    });
  }

  private async take(shot: Shot, room: PictureSize | null, set: (stage: StudioStage) => Promise<void>): Promise<string> {
    const { away, down } = shot;
    const size = this.art.sizeFor({ width: shot.width, height: shot.height }, room);
    const { engine, picture } = this.makeCanvas(size.width, size.height);
    const scene = new Scene(engine);
    try {
      const drawing = this.art.on(scene);
      const library = new ModelLibrary(scene, this.readModel);
      const band = new CampBand(scene, library, drawing);
      const models = new CampModels(scene, library, drawing, () => undefined);
      await set({
        band,
        models,
        size,
        aim: (at, metres) => drawing.look({ eye: at.add(new Vector3(0, away * Math.sin(down), -away * Math.cos(down))), yaw: 0, pitch: down, ahead: away }, 2 * Math.atan(metres / 2 / away)),
      });
      await drawing.draw(band, models);
      return picture();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  }
}

/** What a picture is set up with: figures, things that stand still, its size in points, and where the camera points and how much it sees. */
interface StudioStage {
  readonly band: CampBand;
  readonly models: CampModels;
  readonly size: PictureSize;
  readonly aim: (at: Vector3, metres: number) => void;
}
