import type { CampListener } from "../campMoments";
import { Agenda } from "../onFoot/going/agenda";
import type { Clock } from "../onFoot/going/clock";
import type { Act } from "../onFoot/performer";
import type { Gait } from "../onFoot/rooms";
import { BRISK } from "../onFoot/rooms";
import { HANDS_COME_DOWN } from "../onFoot/walking";
import type { Standing } from "../road/ground";
import { LANDS, SOLD } from "./courses";
import { FALLS } from "./falling";
import { throwsAll } from "./handing";
import type { Load, Loads } from "./loads";
import type { ClientSeen, Haul, Held, Throw, Thrown } from "./loot";
import type { Dropped } from "./pockets";
import { shareOut } from "./pockets";
import type { Sold } from "./sale";
import { sellAll } from "./sale";

/** Somebody throws down all they have to sell, and it is sold where it lies: where that is, and which way whoever threw it looks from there. */
export interface Sale {
  readonly by: string;
  readonly at: Standing;
  readonly thrown: readonly Thrown[];
  readonly sold: readonly Sold[];
}

/** Whoever had the mission done pays somebody. */
export interface Paid {
  readonly to: string;
  readonly dropped: readonly Dropped[];
}

/** What the mission was done for, on its way from one's arms into another's. */
export interface Passed {
  readonly from: string;
  readonly to: string;
  readonly at: number;
}

/** What somebody is seen with: in their arms one of the finds, or what the mission was done for, and on their back a pack. */
export interface SeenWith {
  readonly inArms: number | "prize" | null;
  readonly hasPack: boolean;
}

/** What is thrown to somebody, or passes into their arms, is on its way for so long; and what is sold has turned into gold so long after it has begun to rise, in seconds. */
export const PASSING = 0.6;
export const TURNS_INTO_GOLD = SOLD.lasts * 0.6;
/** Once the last thing is sold, whoever sold it stays for so long: until its gold is in their hand, in seconds. */
const LAST_COINS = TURNS_INTO_GOLD + FALLS + 0.5;
const NOTHING: SeenWith = { inArms: null, hasPack: false };

/**
 * What everybody who came home from a battle has on them, and how it leaves them: thrown down and sold, paid into somebody's hand,
 * or given from arms to arms, each at its moment of the camp's time. It draws nothing: whoever shows it goes by this alone.
 */
export class Goods {
  private readonly clock: Clock;
  private readonly hear: CampListener;
  private readonly agenda = new Agenda();
  /** What there is; null while nobody has brought anything home that is seen. */
  private brought: Haul | null = null;
  /** What everybody still has to sell. */
  private loads: ReadonlyMap<string, Load> = new Map();
  private seen: ReadonlyMap<string, SeenWith> = new Map();
  private sold: readonly Sale[] = [];
  private paid: readonly Paid[] = [];
  private handed: Passed | null = null;
  private awaited: ClientSeen | null = null;
  /** Whose things are where they belong by now, or what is built with them, by the ids their places go by. */
  private away: ReadonlySet<string> = new Set();

  constructor(clock: Clock, hear: CampListener) {
    this.clock = clock;
    this.hear = hear;
  }

  /** Nobody has anything any more, nor is anything lying about. */
  clear(): void {
    this.begin(null, { of: new Map(), brings: null });
  }

  /** They bring this home from now on, in place of whatever there was, and these have it on them; null: nothing. */
  begin(haul: Haul | null, { of, brings }: Pick<Loads, "of" | "brings">): void {
    this.agenda.clear();
    this.brought = haul;
    this.loads = of;
    this.sold = this.paid = [];
    this.handed = null;
    this.away = new Set();
    this.awaited = haul?.client ?? null;
    if (haul?.client || of.size > 0) this.hear({ type: "lootBrought" });
    const loaded = [...of.keys()].map((id) => [id, seenOf(of, id)] as const);
    // Whoever is to have it is seen with it only once it is in their arms.
    const prize = brings === null || !haul?.client ? [] : [brings, haul.client.villagerId];
    this.seen = new Map([...loaded, ...prize.map((id) => [id, { ...seenOf(of, id), inArms: "prize" }] as const)]);
  }

  get haul(): Haul | null {
    return this.brought;
  }

  /** Whoever had the mission done, for as long as they are there for the band alone; null once they have gone back to what they do. */
  get client(): ClientSeen | null {
    return this.awaited;
  }

  /** Whoever had the mission done has done with the band. */
  isSettled(): void {
    this.awaited = null;
  }

  /** Whoever has in their arms what the mission was done for, once they have done with the band; null for nobody. */
  get keeper(): string | null {
    const client = this.awaited ? undefined : this.brought?.client?.villagerId;
    return client !== undefined && this.seen.get(client)?.inArms === "prize" ? client : null;
  }

  /** All that is to be put away by whoever has it in their arms: what the mission was done for, and what somebody in the camp builds with. */
  get toPutAway(): readonly Held[] {
    const { keeper } = this;
    return [...(keeper === null ? [] : [{ id: keeper, whose: keeper }]), ...this.forTheCamp];
  }

  /** Whose things have yet to come to where they belong, or what is to be built with them, by the ids their places go by. */
  get stillOut(): readonly string[] {
    const client = this.brought?.client?.villagerId;
    const isPrizeCarried = [...this.seen.values()].some(({ inArms }) => inArms === "prize");
    return [...(client !== undefined && isPrizeCarried ? [client] : []), ...this.forTheCamp.map(({ whose }) => whose)].filter((whose) => !this.away.has(whose));
  }

  private get forTheCamp(): readonly Held[] {
    return [...this.loads].flatMap(([id, { inArms }]) => {
      const whose = inArms === null ? null : this.brought?.finds[inArms]?.takenTo ?? null;
      return whose === null ? [] : [{ id, whose }];
    });
  }

  /** Whether nobody has anything left to sell, and all that was thrown down is sold. */
  get isSold(): boolean {
    return this.loads.size === 0 && this.agenda.isDone;
  }

  get now(): number {
    return this.clock.now;
  }

  get sales(): readonly Sale[] {
    return this.sold;
  }

  get payments(): readonly Paid[] {
    return this.paid;
  }

  get passed(): Passed | null {
    return this.handed;
  }

  /** What everybody is seen with who has anything. */
  get seenWith(): ReadonlyMap<string, SeenWith> {
    return this.seen;
  }

  /** What somebody still has to sell; null for nothing. */
  loadOf(id: string): Load | null {
    return this.loads.get(id) ?? null;
  }

  /** Whether somebody has their arms full, of what is theirs to carry. */
  isLaden(id: string): boolean {
    return (this.seen.get(id) ?? NOTHING).inArms !== null;
  }

  /** How somebody goes about with what they have, until they are rid of it. */
  gaitOf(id: string): Gait {
    return this.isLaden(id) ? BRISK.laden : BRISK.stroll;
  }

  /** Has something happen at a moment of the camp's time. */
  at(when: number, happens: () => void): void {
    this.agenda.put(when, happens);
  }

  /** Lets what is due by now happen. */
  pass(): void {
    this.agenda.pass(this.clock.now);
  }

  /** Somebody throws down before them all they have, from now on, and it is sold there: what they do for that, and when all of it is over. */
  sell(id: string, stands: Standing, lands: Standing): { readonly acts: readonly Act[]; readonly over: number } {
    const load = this.loads.get(id);
    if (!load) return { acts: [], over: this.now };
    const { acts, drops } = throwsAll(load, stands);
    const thrown = drops.map(({ after, ...drop }) => ({ ...drop, by: id, at: this.now + after }));
    const sold = sellAll(thrown);
    this.loads = without(this.loads, id);
    this.sold = [...this.sold, { by: id, at: lands, thrown, sold }];
    for (const { at, fromArms } of thrown) this.at(at + LANDS, () => this.hear({ type: "lootThrownDown", isLarge: fromArms }));
    for (const { at } of sold) this.at(at + TURNS_INTO_GOLD + FALLS, () => this.hear({ type: "lootPaid", isCoin: true }));
    const thrownAll = this.now + acts.reduce((sum, { lasts }) => sum + lasts, 0) + HANDS_COME_DOWN;
    const over = Math.max(thrownAll, ...sold.map(({ at }) => at + LAST_COINS));
    this.at(over, () => this.emptyArms(id));
    return { acts, over };
  }

  /** Somebody has nowhere to sell what they have: it is seen no more. */
  forget(id: string): void {
    this.loads = without(this.loads, id);
    this.seen = without(this.seen, id);
  }

  /** Whoever had the mission done pays somebody each time their hand opens. */
  pay(to: string, throws: readonly Throw[]): void {
    const pays = this.brought?.client?.pays ?? [];
    const dropped = shareOut(pays, throws);
    this.paid = [...this.paid, { to, dropped }];
    for (const { at, payment } of dropped) this.at(at + FALLS, () => this.hear({ type: "lootPaid", isCoin: pays[payment]?.isCoin ?? true }));
  }

  /** What the mission was done for goes from one's arms into another's then; says when it is there. */
  passOn(from: string, to: string, at: number): number {
    this.handed = { from, to, at };
    this.at(at + PASSING + HANDS_COME_DOWN, () => this.emptyArms(from));
    return at + PASSING;
  }

  /** Somebody sets down what they have where it belongs: it is there from then on, and they have done with it once that is `over`. */
  putAway({ id, whose }: Held, at: number, over: number): void {
    this.at(at, () => {
      this.away = new Set([...this.away, whose]);
    });
    this.at(over, () => this.isRidOf(id));
  }

  /** Somebody has done with what they had in their arms, and may still have something in their pack to sell. */
  isRidOf(id: string): void {
    const load = this.loads.get(id);
    if (load) this.loads = load.inPack.length > 0 ? new Map(this.loads).set(id, { ...load, inArms: null }) : without(this.loads, id);
    this.emptyArms(id);
  }

  private emptyArms(id: string): void {
    this.seen = new Map(this.seen).set(id, { ...(this.seen.get(id) ?? NOTHING), inArms: null });
  }
}

function seenOf(of: Loads["of"], id: string): SeenWith {
  const load = of.get(id);
  return load ? { inArms: load.inArms, hasPack: load.inPack.length > 0 } : NOTHING;
}

const without = <Value>(all: ReadonlyMap<string, Value>, id: string): ReadonlyMap<string, Value> => new Map([...all].filter(([other]) => other !== id));
