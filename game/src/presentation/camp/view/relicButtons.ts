import { Vector3 } from "../../space/vector3";
import { plate, trade } from "../../ui/parts/plate";
import type { CampStage } from "../stage/campStage";
import type { SeenRelic } from "../stage/relics";
import type { Overlay } from "./overlay";
import type { Pickables } from "./pickables";

/** What the names of relics begin with among what can be picked. */
const RELIC = "relic ";
/** A relic no further than this from a viewer who went there by hand can be told from those beside it, in metres. */
const TOLD_APART = 14;

/** Whether something that can be picked is a relic in its place, by its name. */
export const isRelic = (name: string): boolean => name.startsWith(RELIC);

/** The buttons of the relics a band keeps, each there while the viewer has come up to the building it lies in, or stands near enough to tell it apart: it says what the relic is and what it opens. A click on one tells its story. The mouse need only be on its window for it to light up, as the relic alone is a small thing to hit. */
export class RelicButtons {
  private readonly overlay: Overlay;
  private readonly pickables: Pickables;
  /** What the buttons were made of last. */
  private made: readonly SeenRelic[] = [];

  constructor(overlay: Overlay, pickables: Pickables) {
    this.overlay = overlay;
    this.pickables = pickables;
  }

  /** Has a button for each relic that is seen from near now, and for no other. */
  show({ relics, camera, onlooker }: CampStage): void {
    const eye = camera.eye.at;
    const near = relics.seen.filter(({ building, min, max }) => building === onlooker.visited || Vector3.Distance(eye, Vector3.Center(min, max)) < TOLD_APART);
    if (near.length === this.made.length && near.every((relic, index) => isSame(relic, this.made[index]))) return;
    this.made = near;
    for (const relic of near) this.put(relic, relics.openingOf(relic));
    const names = new Set(near.map(({ name }) => name));
    this.pickables.keepOnly((name) => !isRelic(name) || names.has(name));
  }

  private put({ name, building, relic, min, max }: SeenRelic, opening: readonly Vector3[]): void {
    const foot = new Vector3((min.x + max.x) / 2, min.y, min.z);
    const button = this.pickables.put(name, {
      target: { kind: "relic", id: relic.lootId, building },
      isPart: true,
      look: "camp-figure-button",
      label: `${relic.name}. ${relic.opens}.`,
      at: foot,
      ring: 0,
      key: name,
      marks: { relic: relic.lootId },
      face: [plate(relic.name, trade(relic.opens))],
      outline: () => opening,
      lit: (stage) => stage.models.outlineOf(name),
    });
    this.overlay.lay(button, foot, max.y - min.y, (max.x - min.x) / (max.y - min.y));
  }
}

function isSame(one: SeenRelic, other: SeenRelic | undefined): boolean {
  return other !== undefined && one.name === other.name && one.relic.lootId === other.relic.lootId && one.relic.opens === other.relic.opens && Vector3.Distance(one.min, other.min) === 0;
}
