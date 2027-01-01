import type { FigureEngine } from "../../engine/figureEngine";
import { looseIn } from "../../figures/looseThing";
import type { Matrix } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { CampBand } from "../people/campBand";
import type { CampLook } from "../road/campLook";
import type { GroundPoint } from "../road/ground";
import type { Burden } from "../stage/campFigures";
import type { Pour } from "./coins";
import { Coins } from "./coins";
import type { Laid } from "./courses";
import { handedOver, heapedAt, intoHand, lyingFlat, SOLD, standingThere, toTheGround, untilSold } from "./courses";
import type { Goods, Paid, Sale } from "./goods";
import { PASSING, TURNS_INTO_GOLD } from "./goods";
import { TAKING_HAND } from "./handing";
import { heaped } from "./heaped";
import type { Rest } from "./heaped";
import type { ClientSeen, Find, LootPart, Thrown } from "./loot";
import type { Course } from "./looseThings";
import { LooseThings } from "./looseThings";
import type { PriceTag } from "./priceTag";

/** The price of a thing is read over it from just before it is sold, for so long, in seconds, so high over it, in metres. */
const PRICE = { before: 0.15, told: 1, over: 0.18 } as const;
/** A thing without a model takes this much of the ground, in metres. */
const UNSEEN: Laid = { ...lyingFlat([]), wide: 0.1, deep: 0.1, high: 0 };

/** Whatever is on its way or lying somewhere, by its model. */
interface Goes {
  readonly model: string;
  readonly course: Course;
}

/** The price of a thing that is sold: when, and where it is read. */
interface Priced {
  readonly tag: PriceTag;
  readonly at: number;
  readonly over: Vector3;
}

/** One thing that lies where it was thrown down: how it got there, and until when. */
interface Lies {
  readonly find: Find;
  readonly goes: Goes | null;
  readonly middle: Vector3;
  readonly priced: Priced;
}

/** What it takes to show it: what draws all of it and nothing else, in whose hands it is before, and how high the ground is where it falls. */
interface Needs {
  readonly engine: FigureEngine;
  readonly band: Pick<CampBand, "jointOf" | "inArmsOf">;
  readonly look: Pick<CampLook, "lootModel" | "sceneryModel" | "pack">;
  readonly goods: Goods;
  readonly groundAt: (at: GroundPoint) => number;
}

/** All that is seen of what a band brought home once it leaves their hands: thrown down, there until each thing is sold and turns into gold, paid out, or given from arms to arms. */
export class GoodsSeen {
  private readonly needs: Needs;
  private readonly things: LooseThings;
  private readonly coins: Coins;
  /** What all of it was worked out from last, and what came of that. */
  private known: readonly unknown[] = [];
  private going: readonly Goes[] = [];
  private priced: readonly Priced[] = [];
  private isReadyFor: Goods["haul"] = null;

  constructor(needs: Needs) {
    this.needs = needs;
    this.things = new LooseThings(needs.engine);
    this.coins = new Coins(needs.engine);
  }

  get loading(): boolean {
    return this.things.loading;
  }

  /** Has the models of all that they bring ready, before any of it is let go of. */
  makeReady(): void {
    const { goods: { haul } } = this.needs;
    if (haul === this.isReadyFor) return;
    this.isReadyFor = haul;
    const { prize } = this;
    this.things.makeReady([...(haul ? [...haul.finds, ...(haul.client?.pays ?? [])].flatMap((part) => this.modelOf(part) ?? []) : []), ...(prize ? [prize] : [])]);
  }

  /** The model of what the mission was done for; null where nothing is to be handed over. */
  private get prize(): string | null {
    const takes = this.needs.goods.haul?.client?.takes;
    return takes ? this.needs.look.sceneryModel(`props/${takes.propId}`) : null;
  }

  /** What everybody has with them who has anything. */
  get burdens(): ReadonlyMap<string, Burden> {
    const { goods, look } = this.needs;
    const { haul, seenWith } = goods;
    const inArmsOf = (id: string, has: number | "prize" | null) => {
      const model = has === "prize" ? this.prize : has === null ? null : this.modelOf(haul?.finds[has]);
      return model === null ? null : { model, isShown: id === haul?.client?.villagerId || (typeof has === "number" && haul?.finds[has]?.takenTo != null) };
    };
    return new Map([...seenWith].map(([id, { inArms, hasPack }]) => [id, { inArms: inArmsOf(id, inArms), pack: hasPack ? look.pack : null }]));
  }

  private modelOf(part: LootPart | undefined): string | null {
    return !part || part.isCoin ? null : this.needs.look.lootModel(part.lootId);
  }

  /** Puts all of it into the picture as it is now. */
  update(): void {
    // How a thing lies goes by its model, so all of them have to be there.
    if (this.loading) return;
    const { engine, goods } = this.needs;
    const { sales, payments, passed, now } = goods;
    if ([sales, payments, passed].some((each, index) => each !== this.known[index])) this.workOut();
    this.known = [sales, payments, passed];
    engine.begin();
    this.things.draw(this.going, now);
    this.coins.draw(now);
    engine.finish();
    for (const { tag, at } of this.priced) tag.tell(now >= at - PRICE.before && now < at + PRICE.told);
  }

  /** The prices of all that has been thrown down, each over its thing: they can be read only while it is sold. */
  get prices(): readonly Pick<Priced, "tag" | "over">[] {
    return this.priced;
  }

  /** Whether all that they brought has gone where it was to go. */
  get isSettled(): boolean {
    return this.client === null && this.needs.goods.isSold;
  }

  /** Whoever waits for the band; null once they have done with it. */
  get client(): ClientSeen | null {
    return this.needs.goods.client;
  }

  private workOut(): void {
    const { sales, payments } = this.needs.goods;
    const lie = sales.map((sale) => ({ sale, things: this.thrownDown(sale) }));
    this.going = [...lie.flatMap(({ things }) => things.flatMap(({ goes }) => goes ?? [])), ...payments.flatMap((paid) => this.paidOut(paid)), ...this.passedOn()];
    this.priced = lie.flatMap(({ things }) => things.map(({ priced }) => priced));
    this.coins.pour([
      ...payments.flatMap((paid) => this.coinPaid(paid)),
      ...lie.flatMap(({ sale: { by }, things }) => things.map(({ find, middle, priced: { at } }): Pour => ({ at: at + TURNS_INTO_GOLD, funds: find.funds, from: () => middle.add(new Vector3(0, SOLD.rises, 0)), to: this.handOf(by) }))),
    ]);
  }

  /** Every find that somebody throws down, in the order they come to, until it is sold. */
  private thrownDown({ at: lands, thrown, sold }: Sale): readonly Lies[] {
    const finds = this.needs.goods.haul?.finds ?? [];
    const foot = new Vector3(lands.x, this.needs.groundAt(lands), lands.z);
    const all = thrown.flatMap((each) => {
      const find = finds[each.find];
      const soldAt = sold.find((one) => one.find === each.find)?.at;
      if (!find || soldAt === undefined) return [];
      const model = this.modelOf(find);
      const corners = model ? this.things.cornersOf(model) : [];
      return [{ each, find, soldAt, model, laid: corners.length === 0 ? UNSEEN : (find.inArms ? standingThere : lyingFlat)(corners) }];
    });
    const rests = heaped(all.map(({ laid }) => laid));
    return all.map(({ each, find, soldAt, model, laid }, index) => {
      const rest = rests[index] as Rest;
      const lies = heapedAt(laid, rest, foot);
      const middle = foot.add(new Vector3(rest.x, rest.high + laid.high / 2, rest.z));
      const course = toTheGround(each.at, () => this.leaves(each, lies), !each.fromArms, lies);
      return {
        find,
        middle,
        goes: model ? { model, course: untilSold(course, soldAt, middle) } : null,
        priced: { tag: find.price, at: soldAt, over: middle.add(new Vector3(0, laid.high / 2 + PRICE.over, 0)) },
      };
    });
  }

  /** Where a thing is that somebody is about to throw down. */
  private leaves({ by, fromArms }: Thrown, lies: Matrix): Matrix | null {
    return fromArms ? this.needs.band.inArmsOf(by) : this.inHandOf(by, lies.getTranslation().x);
  }

  private handOf(id: string): () => Vector3 | null {
    return () => this.needs.band.jointOf(id, TAKING_HAND);
  }

  private inHandOf(id: string, turn: number): Matrix | null {
    const hand = this.handOf(id)();
    return hand && looseIn(hand, Quaternion.RotationYawPitchRoll(turn, 0, 0));
  }

  private coinPaid({ to, dropped }: Paid): readonly Pour[] {
    return dropped.flatMap(({ at, by, payment, share }): readonly Pour[] => {
      const part = this.payOf(payment);
      return part?.isCoin ? [{ at, funds: part.funds * share, from: this.handOf(by), to: this.handOf(to) }] : [];
    });
  }

  /** What is paid out that isn't coin. */
  private paidOut({ to, dropped }: Paid): readonly Goes[] {
    return dropped.flatMap(({ at, by, payment }, index) => {
      const model = this.modelOf(this.payOf(payment));
      return model ? [{ model, course: intoHand(at, () => this.inHandOf(by, index), this.handOf(to)) }] : [];
    });
  }

  private payOf(payment: number): LootPart | undefined {
    return this.needs.goods.haul?.client?.pays[payment];
  }

  /** What the mission was done for, on its way from arms to arms. */
  private passedOn(): readonly Goes[] {
    const { prize, needs: { goods: { passed }, band } } = this;
    return passed && prize ? [{ model: prize, course: handedOver(passed.at, PASSING, () => band.inArmsOf(passed.from), () => band.inArmsOf(passed.to)) }] : [];
  }
}
