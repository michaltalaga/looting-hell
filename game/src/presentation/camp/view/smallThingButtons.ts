import { Vector3 } from "../../space/vector3";
import type { Spot } from "../../space/vector3";
import { plate, trade } from "../../ui/parts/plate";
import type { CampTarget } from "../campScene";
import { buildingOf } from "../campScene";
import type { CampStage } from "../stage/campStage";
import type { Overlay } from "./overlay";
import type { Pickables } from "./pickables";

/** What the names of small things begin with among what can be picked: they are put down under those too. */
const SMALL = /^(relic|find) /;
/** Something no further than this from a viewer who went there by hand can be told from what lies beside it, in metres: a relic in its window, and what lies on the ground further apart. */
const TOLD_APART = { relic: 14, find: 26 } as const;

/** Whether something that can be picked is one of the small things, by its name. */
export const isSmallThing = (name: string): boolean => SMALL.test(name);

/** A small thing that is seen in the camp. */
interface SmallThing {
  readonly name: string;
  readonly target: CampTarget;
  readonly marks: Readonly<Record<string, string>>;
  /** What it is, and what a click on it opens. */
  readonly called: string;
  readonly opens: string;
  readonly min: Vector3;
  readonly max: Vector3;
  /** The corners of what it is seen through, such as a window, where the mouse need only be on that. */
  readonly opening?: readonly Vector3[];
}

/** The buttons of the small things in the camp, the relics a band keeps and what the stray has brought: each is there while the viewer has come up to the building it lies in, or stands near enough to tell it apart, and says what it is and what it opens. A click on one tells its story. The mouse need only be on a relic's window for it to light up, as the relic alone is a small thing to hit. */
export class SmallThingButtons {
  private readonly overlay: Overlay;
  private readonly pickables: Pickables;
  /** What the buttons were made of last. */
  private made: readonly SmallThing[] = [];

  constructor(overlay: Overlay, pickables: Pickables) {
    this.overlay = overlay;
    this.pickables = pickables;
  }

  /** Has a button for each small thing that is seen from near now, and for no other. */
  show(stage: CampStage): void {
    const near = [...relicsNear(stage), ...findsNear(stage)];
    if (near.length === this.made.length && near.every((thing, index) => isSame(thing, this.made[index]))) return;
    this.made = near;
    for (const thing of near) this.put(thing);
    const names = new Set(near.map(({ name }) => name));
    this.pickables.keepOnly((name) => !isSmallThing(name) || names.has(name));
  }

  private put({ name, target, marks, called, opens, min, max, opening }: SmallThing): void {
    const foot = new Vector3((min.x + max.x) / 2, min.y, min.z);
    const button = this.pickables.put(name, {
      target,
      isPart: true,
      look: "camp-figure-button",
      label: `${called}. ${opens}.`,
      at: foot,
      ring: 0,
      key: name,
      marks,
      face: [plate(called, trade(opens))],
      outline: (stage) => opening ?? stage.models.outlineOf(name),
      lit: (stage) => stage.models.outlineOf(name),
    });
    this.overlay.lay(button, foot, max.y - min.y, (max.x - min.x) / (max.y - min.y));
  }
}

function relicsNear({ relics, camera, onlooker }: CampStage): readonly SmallThing[] {
  return relics.seen.flatMap((seen) => {
    const { name, building, relic: { lootId, name: called, opens }, min, max } = seen;
    const target: CampTarget = { kind: "relic", id: lootId, building };
    const isNear = buildingOf(target) === onlooker.visited || isToldApart({ min, max }, camera.eye.at, TOLD_APART.relic);
    return isNear ? [{ name, target, marks: { relic: lootId }, called, opens, min, max, opening: relics.openingOf(seen) }] : [];
  });
}

function findsNear({ residents: { thieving }, camera }: CampStage): readonly SmallThing[] {
  return thieving.seen.filter((seen) => isToldApart(seen, camera.eye.at, TOLD_APART.find)).map(({ name, find: { id, name: called, opens }, min, max }) => ({ name, target: { kind: "find", id }, marks: { find: id }, called, opens, min, max }));
}

const isToldApart = ({ min, max }: Pick<SmallThing, "min" | "max">, eye: Spot, from: number): boolean => Vector3.Distance(eye, Vector3.Center(min, max)) < from;

function isSame(one: SmallThing, other: SmallThing | undefined): boolean {
  return other !== undefined && one.name === other.name && one.called === other.called && one.opens === other.opens && Vector3.Distance(one.min, other.min) === 0;
}
