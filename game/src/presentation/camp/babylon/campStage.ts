import type { Scene, Vector3 } from "@babylonjs/core";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { CampSceneModel, SceneFighter } from "../campScene";
import { arrangeBand } from "../road/arrangeBand";
import type { Placement } from "../road/arrangeBand";
import type { CampLook } from "../road/campLook";
import { CEMETERY_GATE, layCemetery, markerOf, MARKERS } from "../road/cemetery";
import { missionBoardOf } from "../road/gathering";
import type { Standing } from "../road/ground";
import { POSES } from "../road/poses";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import { CampBand } from "./campBand";
import type { CastMember } from "./campBand";
import type { CampDrawing, CampDrawingMaker, Ringed } from "./campDrawing";
import { CampModels, pointAt } from "./campModels";
import type { Curtained } from "./curtain";
import { MissionSheets } from "./missionSheets";
import { RoadCamera } from "./roadCamera";
import { groundUnderfoot } from "./roadLand";

/** What a fighter covers to the pointer, from the ground up: so tall, in metres, and this share of it wide. Whoever lies down covers their bed. */
const TAKES = { standing: { tall: 1.85, wide: 0.62 }, low: { tall: 1.25, wide: 0.62 }, lying: { tall: 1, wide: 1.5 } } as const;
const LOW: ReadonlySet<string> = new Set(["crouch", "tend", "sit", "sit-talk"]);

/** Where a fighter is in the camp, and what they cover there to the pointer. */
export interface FighterPlace {
  readonly id: string;
  readonly ground: Vector3;
  /** How high over the ground what they are on is, such as a bed, in metres. */
  readonly raised: number;
  /** In metres, and as a share of that. */
  readonly tall: number;
  readonly wide: number;
}

export function placeOf({ id, x, z, doing }: Placement, plan: RoadPlan): FighterPlace {
  const takes = doing === "lie" ? TAKES.lying : LOW.has(doing) ? TAKES.low : TAKES.standing;
  return { id, ground: pointAt({ x, z }, groundUnderfoot(plan, { x, z })), raised: POSES[doing].raised, ...takes };
}

/** Where one of the dead lies. */
export interface GravePlace {
  readonly id: string;
  /** The middle of the grave. */
  readonly ground: Vector3;
}

/** Who is where in the camp, and the beds put out. */
export interface Settled {
  readonly places: readonly FighterPlace[];
  readonly band: readonly CastMember[];
  readonly beds: readonly Standing[];
}

/** A camp laid out one way: what stands where in it, who does what, and the viewer. How all that looks is its drawing's. */
export class CampStage implements Curtained {
  readonly plan: RoadPlan;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly band: CampBand;
  /** The missions' sheets, on the board where the band gathers; null where there is none. */
  readonly sheets: MissionSheets | null;
  private readonly drawing: CampDrawing;
  private readonly whereabouts: Whereabouts;
  /** Whether what stands still has changed since the drawing was told of it. */
  private stale = true;

  constructor(scene: Scene, plan: RoadPlan, look: CampLook, library: ModelLibrary, drawn: CampDrawingMaker, whereabouts: Whereabouts, changed: () => void) {
    this.plan = plan;
    this.whereabouts = whereabouts;
    this.camera = new RoadCamera(scene, plan, whereabouts);
    const { throat } = plan;
    const { lamp } = look.gathering;
    this.drawing = drawn(scene, {
      plan,
      lamp: pointAt(lamp, plan.heightAt(lamp) + lamp.high),
      throat: pointAt(throat, plan.heightAt(throat)),
      viewer: this.camera.camera,
    });
    const restood = () => {
      this.stale = true;
      changed();
    };
    this.models = new CampModels(scene, library, this.drawing, restood);
    this.band = new CampBand(scene, library, this.drawing);
    const board = missionBoardOf(look.gathering);
    this.sheets = board ? new MissionSheets(scene, this.drawing, board, groundUnderfoot(plan, board), restood) : null;
    this.furnish(look);
  }

  get loading(): boolean {
    return this.models.loading || this.band.loading;
  }

  isReady(): boolean {
    return this.drawing.isReady();
  }

  /** Finds everyone something to do, those who have it already the same, and says where each is and how much of the picture they take there. */
  settle(model: CampSceneModel, look: CampLook, plan: RoadPlan): Settled {
    const lively = model.buildings.flatMap(({ id, level, status }) => {
      const plot = plan.plots.find((candidate) => candidate.id === id);
      const standing = status === "building" ? level - 1 : level;
      return plot && standing > 0 ? [{ plot, level: standing, life: look.lifeAt(id) }] : [];
    });
    const { fighters, beds } = this.whereabouts.band = arrangeBand(model.band.map((fighter) => ({ ...fighter, leads: fighter.figure.leader })), look.gathering, lively, this.whereabouts.band);
    const members = new Map(model.band.map((fighter) => [fighter.id, fighter]));
    const places = fighters.map((fighter) => placeOf(fighter, plan));
    const band = fighters.flatMap(({ id, doing, ...at }) => {
      const member = members.get(id);
      const figure = member ? look.figureOf(member) : null;
      return figure ? [{ id, figure, pose: POSES[doing], ...at, height: groundUnderfoot(plan, at) }] : [];
    });
    return { band, places, beds };
  }

  /** Buries the dead, each where they stay however many follow, and says where each lies. */
  bury(dead: readonly SceneFighter[], { cemetery }: CampLook): readonly GravePlace[] {
    const { graves, open, fence, newest } = layCemetery(dead.length);
    const on = (at: Standing) => ({ ...at, height: groundUnderfoot(this.plan, at) });
    const buried = dead.flatMap((fighter, index) => {
      const at = graves[index];
      return at ? [{ id: fighter.id, at: on(at), marker: markerOf({ id: fighter.id, led: fighter.figure.leader, advances: fighter.advances }) }] : [];
    });
    this.models.placeAll("cemetery fence", { model: cemetery.fence, at: fence.map(on) });
    this.models.placeAll("cemetery open grave", { model: cemetery.open, at: open ? [on(open)] : [] });
    for (const marker of MARKERS) this.models.placeAll(`cemetery ${marker}`, { model: cemetery[marker], at: buried.filter((grave) => grave.marker === marker).map(({ at }) => at) });
    this.camera.reachLeft(-newest.x);
    return buried.map(({ id, at }) => ({ id, ground: pointAt(at, at.height) }));
  }

  /** Draws a ring round what is picked and round what is pointed at, and no others. */
  ring(picked: Ringed | null, pointed: Ringed | null): void {
    this.drawing.ring(picked, pointed);
  }

  /** Moves everything on by so many seconds; says whether the viewer moved. */
  update(seconds: number, aspect: number): boolean {
    this.band.update(seconds);
    // Once for everything that came since the last frame: while the camp loads, that is many things.
    if (this.stale) this.drawing.stand(this.models.drawn, this.sheets?.meshes ?? []);
    this.stale = false;
    this.drawing.update(seconds);
    return this.camera.update(seconds, aspect);
  }

  draw(): void {
    this.drawing.draw(this.band);
  }

  /** Puts down what every camp has and what stands where this band gathers. */
  private furnish({ gathering, roadside, models, cemetery, sceneryModel }: CampLook): void {
    const { gate } = this.plan;
    this.models.place("gate", { ...gate, model: models.gate, height: this.plan.heightAt(gate) });
    this.models.place("bridge", { ...this.plan.bridge, model: models.bridge, height: 0 });
    this.models.place("cemetery gate", { ...CEMETERY_GATE, model: cemetery.gate, height: groundUnderfoot(this.plan, CEMETERY_GATE) });
    [...gathering.scenery, ...roadside].forEach(({ model, x, z, turn, scale }, index) => {
      this.models.place(`scenery ${index}`, { x, z, turn, ...(scale === undefined ? {} : { scale }), model: sceneryModel(model), height: groundUnderfoot(this.plan, { x, z }) });
    });
  }
}
