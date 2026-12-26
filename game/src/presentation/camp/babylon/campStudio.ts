import { Quaternion, Scene, Vector3 } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import type { StudioCanvasFactory } from "../../battle/babylon/studioCanvas";
import type { PictureSize } from "../campScene";
import type { PictureTaker } from "../keptPictures";
import type { CampLook, Likeness } from "../road/campLook";
import { POSES } from "../road/poses";
import { CampBand } from "./campBand";
import { LooseThing } from "./looseThing";
import type { Sitting, StudioArt, StudioDrawing } from "./studioArt";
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
/** How a relic's picture is taken: how many points wide and high it usually is, how the relic is turned and how far down the camera looks, in radians, from how far, in metres, and how much of the picture is left free round it. */
const RELIC_SHOT = { points: 192, turned: -0.5, down: 0.6, away: 6, margin: 1.06 } as const;

/** Takes pictures of the band's figures and of its relics against nothing at all, on a stage nobody sees, in the style of its art. */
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
    return this.take({ width, height: height * WITH_WEAPON }, room, async (scene, drawing, size) => {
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
      return band;
    });
  }

  async relic(look: CampLook, lootId: string, room: PictureSize | null): Promise<string | null> {
    const model = look.lootModel(lootId);
    if (model === null) return null;
    const { points, turned, down, away, margin } = RELIC_SHOT;
    return this.take({ width: points, height: points }, room, async (scene, drawing, size) => {
      const relic = new LooseThing(await new ModelLibrary(scene, this.readModel).get(model), (mesh) => drawing.fighters.held(mesh));
      // It lies on nothing, so it throws no shadow.
      drawing.footSpot?.setEnabled(false);
      const lies = Quaternion.RotationYawPitchRoll(turned, 0, 0);
      relic.begin();
      relic.add(Vector3.Zero(), lies);
      relic.finish();
      const { middle, across, high } = extentSeen(relic.cornersOf(Vector3.Zero(), lies), down);
      const metres = Math.max(high, (across * size.height) / size.width) * margin;
      const eye = middle.add(new Vector3(0, away * Math.sin(down), -away * Math.cos(down)));
      drawing.look({ eye, yaw: 0, pitch: down, ahead: away }, 2 * Math.atan(metres / 2 / away));
      return { poses: [], meshes: relic.meshes };
    });
  }

  /** Takes one picture on a stage of its own; `seat` puts there what is in it and turns the camera to it. */
  private async take(usual: PictureSize, room: PictureSize | null, seat: (scene: Scene, drawing: StudioDrawing, size: PictureSize) => Promise<Sitting>): Promise<string> {
    const size = this.art.sizeFor(usual, room);
    const { engine, picture } = this.makeCanvas(size.width, size.height);
    const scene = new Scene(engine);
    try {
      const drawing = this.art.on(scene);
      await drawing.draw(await seat(scene, drawing, size));
      return picture();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  }
}

/** How wide and high these points are together for a viewer who looks down on them by so many radians, and the middle of what they see. */
function extentSeen(points: readonly Vector3[], down: number): { readonly middle: Vector3; readonly across: number; readonly high: number } {
  const up = new Vector3(0, Math.cos(down), Math.sin(down));
  const [left, right] = spanOf(points.map(({ x }) => x));
  const [bottom, top] = spanOf(points.map((point) => Vector3.Dot(point, up)));
  return { middle: new Vector3((left + right) / 2, 0, 0).add(up.scale((bottom + top) / 2)), across: right - left, high: top - bottom };
}

const spanOf = (values: readonly number[]): readonly [number, number] => [values.reduce((least, value) => Math.min(least, value), Infinity), values.reduce((most, value) => Math.max(most, value), -Infinity)];
