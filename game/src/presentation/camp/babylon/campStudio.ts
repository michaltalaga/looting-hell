import { Color3, Color4, HemisphericLight, Scene, TargetCamera, Vector3 } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";
import { gradePicture, GRIM_GRADE } from "../../battle/babylon/atmosphere/pictureGrading";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import { litForTheViewer, surroundings } from "../../battle/babylon/fighterLight";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { modelOfBuilding } from "../campScene";
import type { CampPictures } from "../campScene";
import type { Build, CampLook } from "../road/campLook";
import { POSES } from "../road/poses";
import { CampBand } from "./campBand";
import { CampModels } from "./campModels";

/** Something to draw on, and what is drawn there as a picture's address. */
export interface StudioCanvas {
  readonly engine: AbstractEngine;
  readonly picture: () => string;
}

/** Makes something to draw on, this many points wide and high, that keeps what was drawn. */
export type StudioCanvasFactory = (width: number, height: number) => StudioCanvas;

/** How a kind of picture is taken: its size in points, how much of the world is in it from top to bottom, in metres, from how far, and how far down the camera looks, in radians. */
interface Shot {
  readonly width: number;
  readonly height: number;
  readonly metres: number;
  readonly away: number;
  readonly down: number;
}

/** A fighter head to toe, with room for a raised weapon; everybody at one scale, so a brute is seen to be bigger. */
const FIGHTER: Shot = { width: 360, height: 640, metres: 2, away: 9, down: 0.06 };
/** A building, as large as its picture lets it be: its metres are found from its model. */
const BUILDING: Shot = { width: 480, height: 340, metres: 0, away: 30, down: 0.3 };
/** How much floor shows before a fighter's feet, in metres. */
const FLOOR = 0.07;
/** How much wider and higher a picture is than the building in it. */
const MARGIN = 1.08;
/** The way a fighter and a building are turned to the camera, in degrees. */
const TURNED = { fighter: -26, building: 24 } as const;
const SKY = { colour: "#b3aaa8", ground: "#5a382a", strength: 1.5 } as const;
/** How long a model may take to load before its picture is given up, and how often it is looked at, in ms. */
const PATIENCE = { atMost: 30_000, every: 30 } as const;

/** Takes pictures of the camp's models against nothing at all, one after another, on a stage nobody sees. */
export class CampStudio implements CampPictures {
  private readonly makeCanvas: StudioCanvasFactory;
  private readonly readModel: ReadModel;
  private last: Promise<unknown> = Promise.resolve();

  constructor(makeCanvas: StudioCanvasFactory, readModel: ReadModel) {
    this.makeCanvas = makeCanvas;
    this.readModel = readModel;
  }

  fighter(look: CampLook, recruitId: string, wounded: boolean): Promise<string | null> {
    const figure = look.figureOf(recruitId);
    if (!figure) return Promise.resolve(null);
    return this.inTurn(() => this.take(FIGHTER, look.clips, async ({ band, aim }) => {
      band.show([{ id: recruitId, figure, pose: POSES[wounded ? "crouch" : "stand"], x: 0, z: 0, turn: TURNED.fighter, height: 0 }]);
      await until(() => {
        band.update(0);
        return !band.loading;
      });
      band.update(0);
      aim(new Vector3(0, FIGHTER.metres / 2 - FLOOR, 0), FIGHTER.metres);
    }));
  }

  building(look: CampLook, building: Parameters<CampPictures["building"]>[1]): Promise<string | null> {
    return this.inTurn(() => this.take(BUILDING, look.clips, async ({ models, aim }) => {
      models.place("building", { x: 0, z: 0, turn: TURNED.building, height: 0, model: modelOfBuilding(look, building) });
      await until(() => !models.loading);
      const { min, max } = models.boundsOf("building") ?? { min: Vector3.Zero(), max: Vector3.One() };
      const wide = Math.hypot(max.x - min.x, (max.z - min.z) * Math.sin(BUILDING.down)) * (BUILDING.height / BUILDING.width);
      const high = max.y - min.y + (max.z - min.z) * Math.sin(BUILDING.down);
      aim(min.add(max).scale(0.5), Math.max(wide, high) * MARGIN);
    }));
  }

  /** One picture at a time: each has the graphics card to itself, and the page stays quick meanwhile. */
  private inTurn<T>(take: () => Promise<T>): Promise<T> {
    const taken = this.last.then(take, take);
    this.last = taken;
    return taken;
  }

  private async take({ width, height, away, down }: Shot, clips: Readonly<Record<Build, string>>, set: (stage: StudioStage) => Promise<void>): Promise<string> {
    const { engine, picture } = this.makeCanvas(width, height);
    const scene = new Scene(engine);
    try {
      scene.clearColor = new Color4(0, 0, 0, 0);
      const camera = new TargetCamera("studio camera", new Vector3(0, 0, -away), scene);
      const sky = new HemisphericLight("studio sky", new Vector3(0, 1, -0.4), scene);
      sky.diffuse = Color3.FromHexString(SKY.colour);
      sky.groundColor = Color3.FromHexString(SKY.ground);
      sky.intensity = SKY.strength;
      gradePicture(scene, camera, GRIM_GRADE, false);
      scene.imageProcessingConfiguration.vignetteEnabled = false;
      const library = new ModelLibrary(scene, this.readModel);
      const light = litForTheViewer(scene, camera);
      await set({
        band: new CampBand(scene, library, clips, light, softSpot(scene)),
        models: new CampModels(scene, library, surroundings(scene), () => undefined, light),
        aim: (at, metres) => {
          camera.position = at.add(new Vector3(0, away * Math.sin(down), -away * Math.cos(down)));
          camera.rotation.set(down, 0, 0);
          camera.fov = 2 * Math.atan(metres / 2 / away);
        },
      });
      await scene.whenReadyAsync();
      scene.render();
      return picture();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  }
}

/** What a picture is set up with: figures, things that stand still, and where the camera points and how much it sees. */
interface StudioStage {
  readonly band: CampBand;
  readonly models: CampModels;
  readonly aim: (at: Vector3, metres: number) => void;
}

/** Looks now and again until this is so. */
async function until(so: () => boolean): Promise<void> {
  for (let waited = 0; !so(); waited += PATIENCE.every) {
    if (waited > PATIENCE.atMost) throw new Error("The model took too long to load");
    await new Promise((resolve) => setTimeout(resolve, PATIENCE.every));
  }
}
