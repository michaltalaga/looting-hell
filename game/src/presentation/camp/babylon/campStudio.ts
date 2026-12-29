import { Scene } from "@babylonjs/core";
import { BabylonFigures } from "../../battle/babylon/babylonFigures";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import type { StudioCanvas, StudioCanvasFactory } from "../../battle/babylon/studioCanvas";
import type { FighterFigure } from "../../battle/fighterFigure";
import { bodyPointsOf } from "../../figures/bodyPoints";
import { LooseThing } from "../../figures/looseThing";
import { spotIn } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { Canvas, PictureSize } from "../../ui/piece";
import type { PictureTaker, PortraitTaker, WeaponIconTaker } from "../keptPictures";
import { CampBand } from "../people/campBand";
import { laidAcross, stoutened } from "../people/laidAcross";
import type { CampFigure, CampLook, Likeness } from "../road/campLook";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { BandDrawn } from "./campDrawing";
import type { StudioArt, StudioDrawing } from "./studioArt";
import { until } from "./until";

/** Which way of taking pictures this is. Raise it whenever the same models would come out looking different, so that those made ahead (`tools/campPictures/`) are made again. */
export const STUDIO_RECIPE = 5;
/** The same for portraits. */
export const PORTRAIT_RECIPE = 1;
/** The same for weapons' icons. */
export const ICON_RECIPE = 1;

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
/** How a picture of a thing alone is taken: how many points wide and high it usually is, how far down the camera looks, in radians, from how far, in metres, and how much of the picture is left free round it. */
interface ThingShot {
  readonly points: number;
  readonly down: number;
  readonly away: number;
  readonly margin: number;
}
const RELIC_SHOT: ThingShot = { points: 192, down: 0.6, away: 6, margin: 1.06 };
/** How a relic is turned to the camera, in radians. */
const RELIC_TURNED = -0.5;
/** A weapon is seen flat, as it would hang on a wall. */
const WEAPON_SHOT: ThingShot = { points: 192, down: 0, away: 6, margin: 1.06 };

/** The same seen as an icon, with room for a line round it. */
const ICON_SHOT: ThingShot = { ...WEAPON_SHOT, points: 64, margin: 1.12 };

/** How a portrait is taken: how many points wide and high it is, how far down the camera looks, in radians, from how far, in metres, how much of it a head takes up from top to bottom, hat and all, how much is left free over that, and how far to the side the camera looks past the head, as shares of it: the body, turned as it is, stands out on that side. */
const PORTRAIT = { points: 128, down: 0.05, away: 6, head: 0.8, over: 0.05, aside: 0.07 } as const;
/** The bones of a head, whatever body it is on; what has none is seen whole. */
const ALL_BUT_HEAD = /^(?!(head|jaw)$)/i;

/** How a thing lies in its picture: turned so, and drawn as many times larger along each of its own axes; none: as large as it is. */
interface Laid {
  readonly turned: Quaternion;
  readonly large?: Vector3;
}

/** What is drawn, handed on as a picture's address. */
const PICTURE = ({ picture }: StudioCanvas) => picture();

/** What pictures are taken on, one after another: whatever was in one is ready at once for the next. */
interface Stage {
  readonly canvas: StudioCanvas;
  readonly scene: Scene;
  readonly drawing: StudioDrawing;
  readonly library: ModelLibrary;
  readonly figures: BabylonFigures;
  readonly band: CampBand;
  readonly things: Map<string, LooseThing>;
}

/** Takes pictures of the band's figures, its weapons and its relics against nothing at all, on a stage nobody sees, in the style of its art. The stage stays until the studio rests, as setting it up and making its shaders takes longer than a picture. */
export class CampStudio implements PictureTaker, PortraitTaker, WeaponIconTaker {
  private readonly makeCanvas: StudioCanvasFactory;
  private readonly readModel: ReadModel;
  private readonly art: StudioArt;
  private stage: Stage | null = null;
  private last: Promise<unknown> = Promise.resolve();

  constructor(makeCanvas: StudioCanvasFactory, readModel: ReadModel, art: StudioArt) {
    this.makeCanvas = makeCanvas;
    this.readModel = readModel;
    this.art = art;
  }

  async fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureSize | null): Promise<string | null> {
    const figure = look.figureOf(fighter);
    return figure && this.whole(figure, wounded, 0, room, PICTURE);
  }

  async turned(look: CampLook, fighter: Likeness, wounded: boolean, turned: number, onto: Canvas, room: PictureSize | null): Promise<void> {
    const figure = look.figureOf(fighter);
    if (figure) await this.whole(figure, wounded, turned, room, (canvas) => canvas.copyTo(onto as HTMLCanvasElement));
  }

  /** Somebody head to toe, turned this many degrees further than in their picture, handed on as `given` has it. */
  private whole<Given>(figure: CampFigure, wounded: boolean, turned: number, room: PictureSize | null, given: (canvas: StudioCanvas) => Given): Promise<Given> {
    const { width, height, away, down } = SHOT;
    return this.take({ width, height: height * WITH_WEAPON }, room, async (stage, size) => {
      await seated(stage, figure, POSES[wounded ? "crouch" : "stand"], TURNED + turned);
      // A place taller than a fighter shows more of what is over them.
      const taller = Math.max(1, size.height / size.width / (height / width));
      const metres = SHOT.metres * this.art.headroom * taller;
      const eye = new Vector3(0, metres / 2 - FLOOR + away * Math.sin(down), -away * Math.cos(down));
      stage.drawing.look({ eye, yaw: 0, pitch: down, ahead: away }, 2 * Math.atan(metres / 2 / away));
      return drawnOf(stage);
    }, given);
  }

  async portrait(figure: FighterFigure): Promise<string | null> {
    const { points, down, away, head, over, aside } = PORTRAIT;
    return this.take({ width: points, height: points }, null, async (stage) => {
      // Nothing in its hands, which would only cross its face.
      const band = await seated(stage, { ...figure, held: [], campClips: null }, POSES.stand, TURNED);
      const { middle, high, large } = headIn(band);
      const metres = large / head;
      const eye = middle.add(new Vector3(metres * aside, high / 2 + metres * (over - 1 / 2) + away * Math.sin(down), -away * Math.cos(down)));
      stage.drawing.look({ eye, yaw: 0, pitch: down, ahead: away }, 2 * Math.atan(metres / 2 / away));
      return drawnOf(stage);
    }, PICTURE);
  }

  async relic(look: CampLook, lootId: string, room: PictureSize | null): Promise<string | null> {
    return this.alone(look.lootModel(lootId), room, RELIC_SHOT, () => ({ turned: Quaternion.RotationYawPitchRoll(RELIC_TURNED, 0, 0) }));
  }

  async weapon(look: CampLook, equipmentId: string, room: PictureSize | null): Promise<string | null> {
    return this.alone(look.weaponModel(equipmentId), room, WEAPON_SHOT, (corners) => ({ turned: laidAcross(corners) }));
  }

  async weaponIcon(model: string): Promise<string | null> {
    return this.alone(model, null, ICON_SHOT, (corners) => ({ turned: laidAcross(corners), large: stoutened(corners) }));
  }

  rest(): void {
    const { stage } = this;
    this.stage = null;
    if (stage) retireEngine(stage.canvas.engine, () => stage.scene.dispose());
  }

  /** Takes a picture of one thing as large as fits, as `laid` has it for its corners as they are in its model; null without a model. */
  private async alone(model: string | null, room: PictureSize | null, { points, down, away, margin }: ThingShot, laid: (corners: readonly Vector3[]) => Laid): Promise<string | null> {
    if (model === null) return null;
    return this.take({ width: points, height: points }, room, async ({ drawing, figures, things }, size) => {
      const thing = things.get(model) ?? new LooseThing(await figures.heldOf(model));
      things.set(model, thing);
      const { turned, large } = laid(thing.cornersOf(Vector3.Zero(), Quaternion.Identity()));
      figures.begin();
      thing.add(Vector3.Zero(), turned, large);
      figures.finish();
      const { middle, across, high } = extentSeen(thing.cornersOf(Vector3.Zero(), turned, large), down);
      const metres = Math.max(high, (across * size.height) / size.width) * margin;
      const eye = middle.add(new Vector3(0, away * Math.sin(down), -away * Math.cos(down)));
      drawing.look({ eye, yaw: 0, pitch: down, ahead: away }, 2 * Math.atan(metres / 2 / away));
      return { poses: [], meshes: figures.meshes };
    }, PICTURE);
  }

  /** Takes one picture, once the one before is taken; `seat` puts on the stage what is in it and turns the camera to it, and `given` hands on what was drawn. */
  private take<Given>(usual: PictureSize, room: PictureSize | null, seat: (stage: Stage, size: PictureSize) => Promise<BandDrawn>, given: (canvas: StudioCanvas) => Given): Promise<Given> {
    const taken = this.last.then(async () => {
      const size = this.art.sizeFor(usual, room);
      const stage = this.stage ??= this.open(size);
      stage.canvas.resize(size.width, size.height);
      clear(stage);
      await stage.drawing.draw(await seat(stage, size));
      return given(stage.canvas);
    });
    this.last = taken.catch(() => undefined);
    return taken;
  }

  private open({ width, height }: PictureSize): Stage {
    const canvas = this.makeCanvas(width, height);
    const scene = new Scene(canvas.engine);
    const [drawing, library] = [this.art.on(scene), new ModelLibrary(scene, this.readModel)];
    const figures = new BabylonFigures(scene, library, { dress: drawing.fighters, footSpot: drawing.footSpot });
    return { canvas, scene, drawing, library, figures, band: new CampBand(figures, null, true), things: new Map() };
  }
}

/** Whoever sits there, as they are drawn. */
const drawnOf = ({ band, figures }: Stage): BandDrawn => ({ poses: band.poses, meshes: figures.meshes });

/** Sends off whoever and whatever was in the last picture. */
function clear({ band }: Stage): void {
  band.show([]);
  band.update(0);
}

/** Somebody alone before the camera, held at the start of a pose, or the picture would show whatever they do by the way. Fails where a model of theirs can't be had: a picture is kept, so one without their sword would stay. */
async function seated({ band, library }: Stage, figure: CampFigure, pose: Pose, turn: number): Promise<CampBand> {
  await Promise.all([figure.body, ...figure.held.map(({ model }) => model)].map((model) => library.get(model)));
  band.show([{ id: SITTER, figure, pose: { ...pose, at: 0 }, x: 0, z: 0, turn, height: 0 }]);
  await until(() => {
    band.update(0);
    return !band.loading;
  });
  band.update(0);
  if (band.poses.length === 0) throw new Error(`${figure.body} can't be shown as it does "${pose.clip}"`);
  return band;
}

/** Where the middle of the head of whoever sits there is, how high it is, and how large the longer way as the camera sees it, in metres. */
function headIn({ poses }: Pick<CampBand, "poses">): { readonly middle: Vector3; readonly high: number; readonly large: number } {
  const points = poses.flatMap(({ figure, body, row, placement }) => {
    const held = body.rows.read(row);
    const head = bodyPointsOf(body, figure.show, ALL_BUT_HEAD).as(held);
    const seen = head.length > 0 ? head : bodyPointsOf(body, figure.show).as(held);
    return Array.from({ length: seen.length / 3 }, (_, at) => spotIn(Vector3.FromArray(seen, at * 3), placement));
  });
  const [[left, right], [bottom, top], [near, far]] = [spanOf(points.map(({ x }) => x)), spanOf(points.map(({ y }) => y)), spanOf(points.map(({ z }) => z))];
  return { middle: new Vector3(left + right, bottom + top, near + far).scale(1 / 2), high: top - bottom, large: Math.max(right - left, top - bottom) };
}

/** How wide and high these points are together for a viewer who looks down on them by so many radians, and the middle of what they see. */
function extentSeen(points: readonly Vector3[], down: number): { readonly middle: Vector3; readonly across: number; readonly high: number } {
  const up = new Vector3(0, Math.cos(down), Math.sin(down));
  const [left, right] = spanOf(points.map(({ x }) => x));
  const [bottom, top] = spanOf(points.map((point) => Vector3.Dot(point, up)));
  return { middle: new Vector3((left + right) / 2, 0, 0).add(up.scale((bottom + top) / 2)), across: right - left, high: top - bottom };
}

const spanOf = (values: readonly number[]): readonly [number, number] => [values.reduce((least, value) => Math.min(least, value), Infinity), values.reduce((most, value) => Math.max(most, value), -Infinity)];
