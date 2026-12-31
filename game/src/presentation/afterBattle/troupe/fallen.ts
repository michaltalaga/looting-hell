import type { Fate } from "../../../application/view/viewModel";
import type { Room } from "../../battle/room/room";
import { laidBeside } from "../../camp/onFoot/layingDown";
import type { Act, Stance } from "../../camp/onFoot/performer";
import type { FreePlace } from "../../camp/onFoot/placesRound";
import { FREE, roomDuring, roomThere } from "../../camp/onFoot/rooms";
import type { Standing } from "../../camp/road/ground";
import { clings, getsUp, goesLimp, isUpAfter, lies } from "./acts";
import type { Lying } from "./acts";
import { bare } from "./field";
import type { Field } from "./field";

/** What a fallen fighter held lies along one side of them, in degrees from the way they face. */
const ALONGSIDE = [-90, 90] as const;

/** Whoever gets to their feet turns to what they are to take up, and whoever only sits up to the viewer. */
const WAYS_UP = ["recovered", "wounded"] as const satisfies readonly Fate[];

/** Those who fell, each with what they held on the ground beside them. */
export class Fallen {
  private readonly field: Field;
  private readonly lying = new Map<string, Lying>();

  constructor(field: Field) {
    this.field = field;
    this.layDown();
    for (const { id, fell, fate } of field.members.values()) if (fell) field.begins(id, this.after(id, fate));
  }

  /** How far to a side of the road's middle what fell from anybody's hands reaches, in metres. */
  get halfWide(): number {
    return Math.max(0, ...[...this.lying].flatMap(([id, { laid }]) => (laid ? roomThere(this.field.laid(id), laid) : []).flatMap(({ from, to, reach }) => [Math.abs(from.x) + reach, Math.abs(to.x) + reach])));
  }

  /** How a fallen fighter lies there; nothing for anybody else. */
  of(id: string): Lying | undefined {
    return this.lying.get(id);
  }

  /** The room a fallen fighter's body takes, whatever their fate has it do. */
  bodyOf(id: string): Room {
    const lying = this.lying.get(id);
    return lying ? this.bodyIn(id, lying) : [];
  }

  /** Somebody in their place with nothing going on: a fallen one as this fate has left them, or as they fell while it isn't known. */
  after(id: string, fate: Fate | null): Stance {
    const lying = this.lying.get(id);
    if (!lying || (fate && isUpAfter(fate) && lying.hasMoves)) return this.field.atHome(id);
    if (!fate) return lies(lying);
    const last = meets(lying, fate);
    return last.at(last.lasts);
  }

  private bodyIn(id: string, lying: Lying): Room {
    return [clings(lying), goesLimp(lying), ...WAYS_UP.map((fate) => getsUp(lying, fate))].flatMap((act) => roomDuring(act, (pose) => this.field.rooms(id, [lying.laid ? bare(pose) : pose])));
  }

  /** Everybody who fell lies there, and beside them what fell from their hands, unless they hold nothing or go on holding it. */
  private layDown(): void {
    const fallen = [...this.field.members.values()].filter(({ fell }) => fell);
    for (const { id, spot, hasMoves } of fallen) this.lying.set(id, { spot, hasMoves, laid: hasMoves && this.field.laid(id).length > 0 ? spot : null });
    let things: readonly Room[] = [];
    for (const { id } of fallen) {
      const lying = this.lying.get(id) as Lying;
      if (!lying.laid) continue;
      const laid = this.besideThemselves(id, lying, things);
      this.lying.set(id, { ...lying, laid });
      things = [...things, roomThere(this.field.laid(id), laid)];
    }
  }

  /** Where a fallen fighter stands to take up what fell from their hands: it lies along one side of them, the viewer's if there is room, clear of them, of everybody else and of these things. */
  private besideThemselves(id: string, lying: Lying, things: readonly Room[]): Standing {
    const { spot } = lying;
    const others = [...this.field.members.values()].filter((other) => other.id !== id).map((other) => (other.fell ? this.bodyOf(other.id) : this.field.roomAtHome(other.id)));
    const taken = [...others, ...things];
    const sides = ALONGSIDE.map((way) => spot.turn + way).toSorted((one, other) => Math.abs(one) - Math.abs(other));
    return freest(sides.map((turn) => laidBeside(spot, [turn], this.field.laid(id), [this.bodyIn(id, { ...lying, laid: { ...spot, turn } }), ...taken]))).place;
  }
}

/** What befalls a fallen fighter. */
export const meets = (lying: Lying, fate: Fate): Act => (fate === "dead" ? goesLimp(lying) : getsUp(lying, fate));

/** The first of these places that is free, or else the one nearest to being so. */
export const freest = (places: readonly FreePlace[]): FreePlace => places.find(({ free }) => free >= FREE) ?? places.reduce((one, other) => (other.free > one.free ? other : one));
