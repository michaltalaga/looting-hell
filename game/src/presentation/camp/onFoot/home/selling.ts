import type { Found } from "../../components/bearers";
import type { Goods } from "../../loot/goods";
import { posesOfThrowing } from "../../loot/handing";
import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import type { Goings } from "../goings";
import { Performer } from "../performer";
import { standing, stays } from "../walking";
import { apart } from "../wayRound";
import { inRows } from "./rows";

/** What somebody throws down lands so far before them, in metres. */
const THROWN = 0.8;
/** What two of them throw down lies so far apart at least, and places are looked for in steps of so much, in metres. */
const HEAPS_APART = 1.15;
const STEP = 0.25;
/** Whoever waits for their turn stands so far from there at least, in metres, and no further round it than this to either side, in degrees; so often they look whether there is room for them, in seconds. */
const WAITING = { nearest: 2.6, ways: [-70, 70], looks: 0.5 } as const;
/** Whoever has waited for so long in vain, in seconds, as somebody stays in the way there, throws it down where they are, turned by one of these, in degrees. */
const PATIENCE = { lasts: 10, turns: [0, 45, -45, 90, -90, 135, -135, 180] } as const;

/** Where somebody who buys has things thrown down before them, and whoever and whatever does so now. */
type Buyer = Found<"buys">;
export type Buyers = () => readonly Buyer[];

/** Somebody who has something to sell: they wait for their turn from `since` on, go up to where it lands, or have thrown it down, and until when they stay there. */
interface Seller {
  readonly id: string;
  readonly since: number;
  readonly lands: Standing | null;
  readonly performer: Performer | null;
  readonly over: number;
}

interface Needs {
  readonly goings: Goings;
  readonly goods: Goods;
  readonly buyers: Buyers;
  /** Where they come from: they go to whoever buys the nearest to that. */
  readonly from: { readonly x: number; readonly z: number };
  readonly isWithThem: (id: string) => boolean;
}

/** Those who carried something out of Hell take it to whoever buys, throw it down there, as many beside each other as have room, and see it sold. */
export class Selling {
  private readonly needs: Needs;
  private sellers: readonly Seller[] = [];
  /** When whoever waits looks again whether there is room for them. */
  private looksAt = 0;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** Has somebody go and sell what they have, or wait there until they can. False: they have nothing to sell, or there is no room for them; "not yet" while it isn't known how much room they take. */
  call(id: string, passage: number): boolean | "not yet" {
    const { goings, goods } = this.needs;
    const buyer = this.buyer;
    if (!buyer || !goods.loadOf(id)) return false;
    const sent = this.goesUp(id, buyer);
    if (sent !== false) return sent;
    const waits = goings.firstClearFor(id, inRows(buyer.at, WAITING.nearest, WAITING.ways)(passage), [goods.gaitOf(id).stands]);
    if (waits === "not yet") return waits;
    if (!waits) return false;
    goings.send(id, { ...waits, doing: "stand", goes: goods.gaitOf(id) });
    this.sellers = [...this.sellers, { id, since: goods.now, lands: null, performer: null, over: Infinity }];
    return true;
  }

  get isAnybody(): boolean {
    return this.sellers.length > 0;
  }

  /** Has whoever is there throw down what they have, and the next go up once there is room; says who is done, and stands there with nothing more to do. */
  pass(): readonly string[] {
    const { goings, goods, isWithThem } = this.needs;
    const done = this.sellers.filter(({ over }) => goods.now >= over).map(({ id }) => id);
    for (const id of done) goings.giveBack(id, true);
    this.sellers = this.sellers.filter(({ id }) => !done.includes(id) && isWithThem(id)).map((seller) => (seller.lands && !seller.performer && goings.isInPlace(seller.id) ? this.sells(seller, seller.lands) : seller));
    if (goods.now >= this.looksAt && !this.nextGoesUp()) this.looksAt = goods.now + WAITING.looks;
    return done;
  }

  /** All of it is sold, and they are where they belong at once. */
  end(): void {
    for (const { id } of this.sellers) this.needs.goings.putInPlace(id);
    this.sellers = [];
    this.looksAt = 0;
  }

  /** Whoever has waited the longest goes up, if there is room; says whether there may be some for one more. */
  private nextGoesUp(): boolean {
    const next = this.sellers.find(({ lands }) => !lands);
    const { buyer } = this;
    if (!next || !buyer) return false;
    return this.goesUp(next.id, buyer) !== false || this.throwsWhereTheyAre(next) === true;
  }

  /** Has somebody who has waited for too long already do it there; false as long as they needn't, or have no room for it. */
  private throwsWhereTheyAre({ id, since }: Seller): boolean | "not yet" {
    const { goings, goods } = this.needs;
    const stands = goods.now >= since + PATIENCE.lasts && goings.isInPlace(id) ? goings.stanceOf(id) : null;
    return stands ? this.throwsAt(id, PATIENCE.turns.map((turn) => besideOf({ ...stands, turn: stands.turn + turn }, { x: 0, out: THROWN, turn: 0 }))) : false;
  }

  /** The nearest of those who buy to where the band comes from; null where nobody does. */
  private get buyer(): Buyer | null {
    const { buyers, from } = this.needs;
    return buyers().toSorted((one, other) => apart(one.at, from) - apart(other.at, from))[0] ?? null;
  }

  /** Sends somebody up to whoever buys, as near to the middle there as there is room; false where there is none now. */
  private goesUp(id: string, { at, says: { wide } }: Buyer): boolean | "not yet" {
    const taken = this.sellers.flatMap(({ lands }) => lands ?? []);
    const steps = Math.floor(wide / 2 / STEP);
    const lands = Array.from({ length: 2 * steps + 1 }, (_, nth) => (nth % 2 === 0 ? 1 : -1) * Math.ceil(nth / 2) * STEP).map((x) => besideOf(at, { x, out: 0, turn: 180 }));
    return this.throwsAt(id, lands.filter((place) => taken.every((other) => apart(place, other) >= HEAPS_APART)));
  }

  /** Sends somebody to throw down what they have on the first of these places before which they have room to stand and do it; false where that is none of them. */
  private throwsAt(id: string, lands: readonly Standing[]): boolean | "not yet" {
    const { goings, goods } = this.needs;
    const load = goods.loadOf(id);
    if (!load) return false;
    const stands = new Map(lands.map((place) => [besideOf(place, { x: 0, out: -THROWN, turn: 0 }), place]));
    const gait = goods.gaitOf(id);
    const place = goings.firstClearFor(id, [...stands.keys()], [gait.stands, ...posesOfThrowing(load)]);
    if (place === "not yet") return place;
    const there = place && stands.get(place);
    if (!place || !there) return false;
    goings.send(id, { ...place, doing: "stand", goes: gait });
    this.sellers = [...this.sellers.filter((seller) => seller.id !== id), { id, since: goods.now, lands: there, performer: null, over: Infinity }];
    return true;
  }

  private sells(seller: Seller, lands: Standing): Seller {
    const { goings, goods } = this.needs;
    const { now } = goods;
    const { x, z, turn } = goings.stanceOf(seller.id) ?? lands;
    const stands = { x, z, turn };
    const { acts, over } = goods.sell(seller.id, stands, lands);
    const performer = new Performer(standing(stands, goods.gaitOf(seller.id).stands), now);
    performer.thereafter(now, ...acts, stays(standing(stands), 0));
    goings.lend(seller.id, () => performer.at(goods.now));
    return { ...seller, performer, over };
  }
}
