import type { FindModel } from "../../../application/view/findModel";
import { apart } from "../../battle/room/lines";
import type { Vector3 } from "../../space/vector3";
import type { CampSceneModel } from "../campScene";
import { bearersOf } from "../components/bearers";
import type { CampBearers, Found } from "../components/bearers";
import { villagersWithComponents } from "../components/bearersInCamp";
import type { Stance } from "../onFoot/performer";
import { atItsPaws } from "../onFoot/postures/atItsFind";
import type { Placement } from "../road/arrangeBand";
import type { CampLook } from "../road/campLook";
import { goesStealing, staysAway, stopToRob } from "../road/goesStealing";
import type { Standing } from "../road/ground";
import { POSES } from "../road/poses";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import type { CampModels } from "./campModels";

/** What of all that lies in the camp was stolen, by the names it is put down under. */
const FIND = /^find /;
/** A dog that steps over what it brought puts its paws in it: it goes round even the lowest of it. */
const STEPPED_OVER = 0;
const nameOf = (place: number) => `find ${place}`;

/** What thieving needs of the camp. */
interface ThievesCamp {
  readonly models: CampModels;
  readonly plan: RoadPlan;
  readonly look: Pick<CampLook, "lootModel" | "villager">;
  readonly whereabouts: Pick<Whereabouts, "hoard">;
  /** Who robs here, what can be robbed, and where it is taken. */
  readonly bearers: Pick<CampBearers, "with">;
  /** Whether nobody is at work at something that can be robbed, so that a thief gets near it. */
  readonly isLeftAlone: (there: Found<"robbed">) => boolean;
  /** How somebody is now, by their id; null while they aren't seen. */
  readonly stanceOf: (id: string) => Stance | null;
}

/** Something stolen that is to be seen at a thief's home, by the name it is put down under, and between which corners. */
export interface SeenFind {
  readonly name: string;
  readonly find: FindModel;
  readonly min: Vector3;
  readonly max: Vector3;
}

/**
 * Has whoever robs (`robs`) steal from whatever can be robbed (`robbed`) and take it to where such things are put down
 * (`hoards`): what they go for, and what lies there of all they have brought. How they get there is the same as for everybody.
 */
export class Thieving {
  private readonly camp: ThievesCamp;
  private thief: Found<"robs"> | null = null;

  constructor(camp: ThievesCamp) {
    this.camp = camp;
  }

  /** These may lie there, and those of them that are wanted are to be had from now on, one after each battle; says where everybody is about then, the thief among them on their way to steal, and nobody in their way there, or by where they are to be alone. A camp has one: any others stay honest. */
  settle({ finds, lastBattle }: Pick<CampSceneModel, "finds" | "lastBattle">, residents: readonly Placement[]): readonly Placement[] {
    const { whereabouts: { hoard }, look, stanceOf } = this.camp;
    this.thief = bearersOf("robs", villagersWithComponents(look, residents.map(({ id }) => id), (id) => residents.find((resident) => resident.id === id) ?? null))[0] ?? null;
    const { thief, places } = this;
    if (!thief) return residents;
    const open = this.camp.bearers.with("robbed").filter((there) => this.camp.isLeftAlone(there));
    const sourceOf = ({ kind, whose, isWanted }: FindModel) => (isWanted ? open : []).find((there) => there.says.finds.includes(kind) && (whose === null || there.whose === whose));
    hoard.settle({ finds, sourceOf: (find) => sourceOf(find)?.id ?? null, places: places.length, battle: lastBattle.id, isBringing: stanceOf(thief.id)?.pose.inMouth !== undefined });
    this.put();
    const source = hoard.next && sourceOf(hoard.next);
    const { next, nextPlace, lying } = hoard;
    const theft = { atHome: thief.says.atHome, places, next, nextPlace, lying, source: source ? stopToRob(source) : null };
    const makesRoom = (resident: Placement) => (source ? staysAway(resident, source.at, source.says.whenAlone ?? false) : resident);
    return residents.map((resident) => (resident.id === thief.id ? goesStealing(resident, theft) : makesRoom(resident)));
  }

  /** Looks whether the thief has just laid down what they went for; it stays there from then on. */
  hasLaidDown(): boolean {
    const { places, thief, camp: { whereabouts: { hoard }, stanceOf } } = this;
    const stance = thief && stanceOf(thief.id);
    if (!hoard.next || !stance || stance.pose.clip !== POSES[thief.says.atHome].clip || stance.pose.inMouth !== undefined) return false;
    const nearest = places.toSorted((one, other) => apart(one, stance) - apart(other, stance))[0];
    if (!nearest || places.indexOf(nearest) !== hoard.nextPlace) return false;
    hoard.lay();
    this.put();
    return true;
  }

  /** The names of what lies there: everybody goes round it, the thief too. */
  get names(): readonly string[] {
    return this.camp.whereabouts.hoard.lying.map(({ place }) => nameOf(place)).filter((name) => this.camp.models.isShown(name));
  }

  /** What of all that was stolen is to be seen now. */
  get seen(): readonly SeenFind[] {
    const { models, whereabouts: { hoard } } = this.camp;
    return hoard.lying.flatMap(({ find, place }) => {
      const bounds = models.isShown(nameOf(place)) ? models.boundsOf(nameOf(place)) : null;
      return bounds ? [{ name: nameOf(place), find, ...bounds }] : [];
    });
  }

  /** Where things are put down, in the order these places fill. */
  private get places(): readonly Standing[] {
    return this.camp.bearers.with("hoards").map(({ at }) => at);
  }

  /** Has all of it lie where it was left, and what the thief goes for be ready there, so that it is seen from the very moment they let go of it. */
  private put(): void {
    const { places, camp: { models, plan, look, whereabouts: { hoard } } } = this;
    const { lying, next, nextPlace } = hoard;
    const all = [...lying.map((each) => ({ ...each, isThere: true })), ...(next ? [{ find: next, place: nextPlace, isThere: false }] : [])];
    const placed = all.flatMap(({ find, place, isThere }) => {
      const [model, at] = [look.lootModel(find.kind), places[place]];
      if (model === null || !at) return [];
      const lies = atItsPaws(at);
      models.place(nameOf(place), { ...lies, model, height: groundUnderfoot(plan, lies), steppedOver: STEPPED_OVER });
      models.show(nameOf(place), isThere);
      return [nameOf(place)];
    });
    models.keepOnly((name) => !FIND.test(name) || placed.includes(name));
  }
}
