import type { Mesh, Scene } from "@babylonjs/core";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { CampBand } from "../../camp/babylon/campBand";
import type { CampDress } from "../../camp/babylon/campDrawing";
import { looseIn } from "../../camp/babylon/looseThing";
import type { Overlay } from "../../camp/babylon/overlay";
import type { CampLook } from "../../camp/road/campLook";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { Find, Haul, LootPart } from "../afterBattleView";
import { heaped } from "../heaped";
import type { Thrown } from "../troupe/bringing";
import type { Passed } from "../troupe/dealing";
import { PASSING } from "../troupe/dealing";
import type { Dropped } from "../troupe/pockets";
import type { Sold } from "../troupe/sale";
import { restIn } from "./chestRoom";
import type { Pour } from "./coins";
import { Coins } from "./coins";
import type { Laid } from "./courses";
import { handedOver, heapedAt, intoChest, lyingFlat, ontoPile, SOLD, standingThere, untilSold } from "./courses";
import type { Course } from "./looseThings";
import { LooseThings } from "./looseThings";

/** The hand that takes things out of a pocket or a pack, by its bone. */
const TAKING_HAND = "hand_l";
/** What is sold turns into gold this long after it has begun to rise, in seconds. */
export const TURNS_INTO_GOLD = SOLD.lasts * 0.6;
/** The price of a thing is read over it from just before it is sold, for so long, in seconds, so high over it, in metres. */
const PRICE = { before: 0.15, told: 1, over: 0.18 } as const;
/** A thing without a model takes this much of the pile, in metres. */
const UNSEEN: Laid = { ...lyingFlat([]), wide: 0.1, deep: 0.1, high: 0 };

/** Whatever is on its way or lying somewhere, by its model. */
interface Goes {
  readonly model: string;
  readonly course: Course;
}

/** What draws the band's loot: the scene, its models, how things are dressed, and the band whose hands it leaves. */
export interface LootDrawnWith {
  readonly scene: Scene;
  readonly library: ModelLibrary;
  readonly drawing: Pick<CampDress, "fighters">;
  readonly band: Pick<CampBand, "jointOf" | "inArmsOf">;
}

/** Where the loot goes: the foot of the chest, and the middle of the ground the pile is on. */
export interface LootPlaces {
  readonly chest: Vector3;
  readonly pile: Vector3;
}

/**
 * All that is seen of what a battle brought: the finds thrown onto a pile, there until each is sold and turns into gold, what
 * the client pays, and what they have in their arms for it.
 */
export class LootSeen {
  private readonly look: CampLook;
  private readonly haul: Haul;
  private readonly band: LootDrawnWith["band"];
  private readonly things: LooseThings;
  private readonly coins: Coins;
  private places: LootPlaces = { chest: Vector3.Zero(), pile: Vector3.Zero() };
  private lying: readonly number[] = [];
  private thrown: readonly Thrown[] = [];
  private sold: readonly Sold[] = [];
  private paid: readonly Dropped[] = [];
  private passed: { readonly to: string; readonly how: Passed } | null = null;
  /** Null until all of it has been worked out since the last change. */
  private going: { readonly goes: readonly Goes[]; readonly prices: readonly Priced[] } | null = null;

  constructor({ scene, library, drawing, band }: LootDrawnWith, look: CampLook, haul: Haul) {
    this.look = look;
    this.haul = haul;
    this.band = band;
    this.things = new LooseThings(library, drawing);
    this.coins = new Coins(scene, drawing);
    this.things.makeReady([...haul.finds, ...haul.pay].flatMap((part) => this.modelOf(part) ?? []));
    if (this.prize) this.things.makeReady([this.prize]);
  }

  get loading(): boolean {
    return this.things.loading;
  }

  get meshes(): readonly Mesh[] {
    return [this.coins.mesh, ...this.things.meshes];
  }

  /** The model of what the client is to have; null where they get nothing they could hold. */
  get prize(): string | null {
    const { client } = this.haul;
    return client?.takes ? this.look.sceneryModel(`props/${client.takes.propId}`) : null;
  }

  private modelOf(part: LootPart | undefined): string | null {
    return !part || part.isCoin ? null : this.look.lootModel(part.lootId);
  }

  /** Where all of it goes, and which of the finds lie on the pile from the beginning. */
  layOut(places: LootPlaces, lying: readonly number[]): void {
    this.change({ places, lying });
  }

  /** The finds are thrown onto the pile then, and sold then. */
  throwDown(thrown: readonly Thrown[], sold: readonly Sold[]): void {
    this.change({ thrown, sold });
  }

  /** The client pays so, and gets what they asked for then, if anything. */
  settleUp(paid: readonly Dropped[], passed: { readonly to: string; readonly how: Passed } | null): void {
    this.change({ paid, passed });
  }

  update(now: number): void {
    // How a thing lies goes by its model, so all of them have to be there.
    if (this.loading) return;
    this.going ??= this.workedOut();
    this.things.show(this.going.goes, now);
    this.coins.update(now);
  }

  /** Lays the price of whatever is being sold over it. */
  layTags(overlay: Overlay, now: number): void {
    for (const { find, at, over } of this.going?.prices ?? []) {
      overlay.lay(find.price, over, 0);
      find.price.classList.toggle("told", now >= at - PRICE.before && now < at + PRICE.told);
    }
  }

  private change(to: { readonly places?: LootPlaces; readonly lying?: readonly number[]; readonly thrown?: readonly Thrown[]; readonly sold?: readonly Sold[]; readonly paid?: readonly Dropped[]; readonly passed?: LootSeen["passed"] }): void {
    Object.assign(this, to);
    this.going = null;
  }

  private workedOut(): { readonly goes: readonly Goes[]; readonly prices: readonly Priced[] } {
    const { chest } = this.places;
    const onPile = this.onPile();
    const sales = onPile.flatMap(({ find, middle, top, soldAt }) => (soldAt === null ? [] : [{ find, middle, at: soldAt, over: new Vector3(middle.x, top + PRICE.over, middle.z) }]));
    const coin = this.paid.filter(({ payment }) => this.haul.pay[payment]?.isCoin);
    this.coins.pour([
      ...coin.map(({ at, by, payment, share }): Pour => ({ at, funds: (this.haul.pay[payment]?.funds ?? 0) * share, from: () => this.band.jointOf(by, TAKING_HAND) })),
      ...sales.map(({ find, middle, at }): Pour => ({ at: at + TURNS_INTO_GOLD, funds: find.funds, from: () => middle.add(new Vector3(0, SOLD.rises, 0)) })),
    ], chest);
    return { goes: [...onPile.flatMap(({ goes }): readonly Goes[] => (goes ? [goes] : [])), ...this.intoChest(), ...this.toClient()], prices: sales };
  }

  /** Every find that is thrown onto the pile or lies there, in the order they come to. */
  private onPile() {
    const comes = [...this.lying.map((find) => ({ find, thrown: null })), ...this.thrown.map((thrown) => ({ find: thrown.find, thrown }))];
    const finds = comes.map(({ find, thrown }) => {
      const found = this.haul.finds[find] as Find;
      const model = this.modelOf(found);
      const corners = model ? this.things.cornersOf(model) : [];
      return { find, found, thrown, model, laid: corners.length === 0 ? UNSEEN : (found.inArms ? standingThere(corners) : lyingFlat(corners)) };
    });
    const rests = heaped(finds.map(({ laid }) => laid));
    return finds.map(({ find, found, thrown, model, laid }, index) => {
      const lies = heapedAt(laid, rests[index] as (typeof rests)[number], this.places.pile);
      const { x, y, z } = lies.getTranslation();
      const rest = rests[index] as (typeof rests)[number];
      const [foot, top] = [this.places.pile.y + rest.high, this.places.pile.y + rest.high + laid.high];
      const middle = new Vector3(this.places.pile.x + rest.x, (foot + top) / 2, this.places.pile.z + rest.z);
      const soldAt = this.sold.find((each) => each.find === find)?.at ?? null;
      const comesHere: Course = thrown ? ontoPile(thrown.at, () => this.leaves(thrown, new Vector3(x, y, z)), !thrown.fromArms, lies) : () => lies;
      return { find: found, middle, top, soldAt, goes: model ? { model, course: soldAt === null ? comesHere : untilSold(comesHere, soldAt, middle) } : null };
    });
  }

  /** Where a thing is that somebody is about to throw down. */
  private leaves({ by, fromArms }: Thrown, otherwise: Vector3) {
    if (fromArms) return this.band.inArmsOf(by);
    const hand = this.band.jointOf(by, TAKING_HAND);
    return hand && looseIn(hand, Quaternion.RotationYawPitchRoll(otherwise.x, 0, 0));
  }

  /** What the client pays with that isn't coin. */
  private intoChest(): readonly Goes[] {
    const relics = this.paid.flatMap(({ payment, at, by }) => {
      const model = this.modelOf(this.haul.pay[payment]);
      return model ? [{ model, at, by }] : [];
    });
    return relics.map(({ model, at, by }, index) => {
      const lies = { at: this.places.chest.add(restIn(index * 10, relicSpot(index))), turn: 0.5 + index };
      const held = () => {
        const hand = this.band.jointOf(by, TAKING_HAND);
        return hand && looseIn(hand, Quaternion.RotationYawPitchRoll(lies.turn, 0, 0));
      };
      return { model, course: intoChest(at, held, lies) };
    });
  }

  private toClient(): readonly Goes[] {
    const { passed, prize } = this;
    if (!passed || !prize) return [];
    const { to, how: { from, at } } = passed;
    return [{ model: prize, course: handedOver(at, PASSING, () => this.band.inArmsOf(from), () => this.band.inArmsOf(to), this.things.cornersOf(prize)) }];
  }
}

/** A find that is sold: when, and where its price is read. */
interface Priced {
  readonly find: Find;
  readonly at: number;
  readonly over: Vector3;
}

/** Relics lie side by side, from the middle of the chest outward. */
function relicSpot(index: number): { readonly x: number; readonly z: number } {
  const side = index % 2 === 0 ? 1 : -1;
  return { x: (side * Math.ceil(index / 2) * 0.42) % 0.9, z: index % 3 === 0 ? -0.1 : 0.25 };
}
