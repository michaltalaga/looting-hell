import { thingOf } from "../../onFoot/inTheWay";
import type { CampLook } from "../../road/campLook";
import { CEMETERY_GATE } from "../../road/cemetery";
import { missionBoardOf } from "../../road/gathering";
import type { Scenery } from "../../road/gathering";
import type { TallThing } from "../../road/headroom";
import { GATE_FOOT } from "../../road/roadPlan";
import type { RoadPlan } from "../../road/roadPlan";
import type { CampModels } from "../campModels";
import { groundUnderfoot } from "../roadLand";

/** Nobody comes nearer to the gate of Hell than on the road through it, this far to either side, in metres. */
const GATE_PASSED = 3.5;
/** What every camp has, by the names it is put down under. */
const FIXTURES = ["gate", "bridge", "cemetery gate"] as const;

/** What stands in the camp whoever is there and whatever happens: what every camp has, what stands where this band gathers, and what stands along the road. */
export class Furnishings {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  /** By the names it is put down under. */
  private readonly scenery: readonly (readonly [name: string, thing: Scenery])[];
  /** The name the board of missions is put down under; null where there is none. */
  readonly board: string | null;

  constructor(models: CampModels, plan: RoadPlan, { gathering, roadside }: Pick<CampLook, "gathering" | "roadside">) {
    this.models = models;
    this.plan = plan;
    this.scenery = [...gathering.scenery, ...roadside].map((thing, index) => [`scenery ${index}`, thing]);
    const board = missionBoardOf(gathering);
    this.board = this.scenery.find(([, thing]) => thing === board)?.[0] ?? null;
  }

  /** Puts all of it down. */
  putDown({ models, cemetery, sceneryModel }: Pick<CampLook, "models" | "cemetery" | "sceneryModel">): void {
    const { gate, throat, bridge } = this.plan;
    this.models.place("gate", { ...gate, model: models.gate, height: this.plan.heightAt(gate), passed: { from: throat, to: { x: gate.x, z: GATE_FOOT }, clear: GATE_PASSED } });
    this.models.place("bridge", { ...bridge, model: models.bridge, height: 0 });
    this.models.place("cemetery gate", { ...CEMETERY_GATE, model: cemetery.gate, height: groundUnderfoot(this.plan, CEMETERY_GATE) });
    for (const [name, { model, x, z, turn, scale }] of this.scenery) this.models.place(name, { x, z, turn, ...(scale === undefined ? {} : { scale }), model: sceneryModel(model), height: groundUnderfoot(this.plan, { x, z }) });
  }

  get names(): readonly string[] {
    return [...FIXTURES, ...this.scenery.map(([name]) => name)];
  }

  /** What the viewer goes over, not through. */
  get tall(): readonly TallThing[] {
    return this.scenery.map(([name, thing]) => ({ room: thingOf(this.models.cornersOf(name), thing), top: this.models.topOf(name) ?? 0 }));
  }
}
