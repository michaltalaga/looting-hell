import type { GlowingPiece } from "../../battle/stage/scenery/glowingPieces";
import { Vector3 } from "../../space/vector3";
import { thingOf } from "../onFoot/inTheWay";
import type { CampLook } from "../road/campLook";
import type { Scenery } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import { wayOf } from "../road/ground";
import type { TallThing } from "../road/headroom";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { GATE_FOOT } from "../road/roadPlan";
import { isThereWith, missionBoardOf, namedScenery, tallyBoardOf } from "../road/sceneryNow";
import type { CampModels } from "./campModels";
import { glowingAlongTheRoad } from "./glowing";
import { Notices } from "./notices";

/** Nobody comes nearer to the gate of Hell than on the road through it, this far to either side, in metres. */
const GATE_PASSED = 6;
/** The face that the hill of the gate has on its front, by which one goes into Hell: how wide and high it is, how high its middle, and how far before the hill's own, in metres. */
const FACE = { wide: 21, high: 18, up: 8.6, before: 4 } as const;
/** So many corners the line round it has. */
const FACE_CORNERS = 20;
const NOTHING: readonly Vector3[] = [];
/** The ground under something heavy is looked at in so many places round it. */
const BEDDED_AT = 12;
/** What every camp has, by the names it is put down under. */
const FIXTURES = ["gate", "bridge", "cemetery gate"] as const;

/** What says what stands there, and as what. */
type FurnishedLook = Pick<CampLook, "gathering" | "roadside" | "sceneryModel" | "noticeAt" | "propLook">;

/** What stands in the camp whoever is there and whatever is built: what every camp has, what stands where this band gathers, what stands along the road, some of it only while a drollery is there, and the notices at the gate of Hell. */
export class Furnishings {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  private readonly faceOutline: readonly Vector3[];
  private readonly look: FurnishedLook;
  /** By the names it is put down under. */
  private readonly scenery: readonly (readonly [name: string, thing: Scenery])[];
  /** The names that the board of missions, and the one that missions without a death are counted on, are put down under; null where there is none. */
  readonly board: string | null;
  readonly tally: string | null;
  readonly notices: Notices;

  constructor(models: CampModels, plan: RoadPlan, look: FurnishedLook) {
    this.models = models;
    this.plan = plan;
    this.faceOutline = faceOf(plan);
    this.look = look;
    this.notices = new Notices(models, plan, look);
    this.scenery = namedScenery(look);
    const nameOf = (one: Scenery | undefined) => this.scenery.find(([, thing]) => thing === one)?.[0] ?? null;
    this.board = nameOf(missionBoardOf(look));
    this.tally = nameOf(tallyBoardOf(look));
  }

  /** What the face on the gate of Hell covers; nothing until it is drawn. */
  get face(): readonly Vector3[] {
    return this.models.outlineOf("gate").length > 0 ? this.faceOutline : NOTHING;
  }

  /** Puts down what every camp has; the cemetery's gate only where that is there by now. */
  putDown({ models, cemetery }: Pick<CampLook, "models" | "cemetery">): void {
    const { gate, throat, bridge, graveyard: { hasGate, entrance } } = this.plan;
    this.models.place("gate", { ...gate, model: models.gate, height: this.plan.heightAt(gate), passed: { from: throat, to: { x: gate.x, z: GATE_FOOT }, clear: GATE_PASSED } });
    this.models.place("bridge", { ...bridge, model: models.bridge, height: 0 });
    if (hasGate) this.models.place("cemetery gate", { ...entrance, model: cemetery.gate, height: groundUnderfoot(this.plan, entrance) });
  }

  /** Has the rest stand there as it does with these drolleries, and puts up these notices, each by id. */
  settle(drolleries: readonly string[], notices: readonly string[]): void {
    this.notices.settle(notices);
    for (const [name, thing] of this.scenery) {
      const { model, x, z, turn, scale, bedded, leans } = thing;
      if (isThereWith(thing, drolleries)) this.models.place(name, { x, z, turn, ...(scale === undefined ? {} : { scale }), ...(leans === undefined ? {} : { leans }), model: this.look.sceneryModel(model), height: this.groundOf({ x, z }, bedded) });
      else this.models.remove(name);
    }
  }

  /** How high the ground is where something stands, the lowest of it for what lies on so much. */
  private groundOf({ x, z }: GroundPoint, bedded = 0): number {
    const round = bedded > 0 ? Array.from({ length: BEDDED_AT }, (_, index) => wayOf((index * 360) / BEDDED_AT)) : [];
    return Math.min(...[{ x: 0, z: 0 }, ...round].map((way) => groundUnderfoot(this.plan, { x: x + way.x * bedded, z: z + way.z * bedded })));
  }

  /** What of it shines by itself with these drolleries, such as lamps. */
  shining(drolleries: readonly string[]): readonly GlowingPiece[] {
    return glowingAlongTheRoad(this.look, drolleries, (at) => groundUnderfoot(this.plan, at));
  }

  get names(): readonly string[] {
    return [...FIXTURES, ...this.scenery.map(([name]) => name), ...this.notices.names];
  }

  /** What the viewer goes over, not through. */
  get tall(): readonly TallThing[] {
    return [...this.scenery.map(([name, thing]) => ({ room: thingOf(this.models.cornersOf(name), thing), top: this.models.topOf(name) ?? 0 })), ...this.notices.tall];
  }
}

/** The line round the face on the gate: only this lights up, as the hill itself shuts the whole valley. */
function faceOf(plan: RoadPlan): readonly Vector3[] {
  const { gate } = plan;
  const middle = new Vector3(gate.x, plan.heightAt(gate) + FACE.up, gate.z - FACE.before);
  return Array.from({ length: FACE_CORNERS }, (_, corner) => {
    const turn = (corner / FACE_CORNERS) * 2 * Math.PI;
    return middle.add(new Vector3((Math.cos(turn) * FACE.wide) / 2, (Math.sin(turn) * FACE.high) / 2, 0));
  });
}
