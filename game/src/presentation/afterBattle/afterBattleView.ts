import type { FigureModel } from "../../application/view/figureModel";
import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import type { TagOver } from "../ui/parts/tagOver";
import type { Piece } from "../ui/piece";
import type { Place } from "../ui/place";
import type { PriceTag } from "./priceTag";

/** Somebody who fought, as they are shown after the battle. */
export interface Fought {
  readonly id: string;
  readonly recruitId: string;
  /** The injuries they came to the battle with for good, by id. */
  readonly lastingInjuries: readonly string[];
  /** The lasting injury this battle gave them, by id, which shows once their fate is; null for none. */
  readonly scar: string | null;
  readonly figure: FigureModel;
  /** Whether they were taken out. */
  readonly fell: boolean;
  /** What became of one who fell, once the player knows it: a view made after that shows it from the start. */
  readonly fate: Fate | null;
  /** What the player reads and clicks of them, and what covers them in the picture: the view lays both where they are seen. */
  readonly over: TagOver;
}

/** Part of one kind of loot: of which kind, by its place among them, how much of all of that kind it is, from 0 to 1, and what it is worth. */
export interface LootPart {
  readonly lootId: string;
  readonly spoil: number;
  readonly share: number;
  readonly funds: number;
  /** Whether it is coin in nothing, which is seen only as it is poured; carried out in a chest, it is that chest. */
  readonly isCoin: boolean;
}

/** One thing the band carried out, which it throws onto a pile and sells. */
export interface Find extends LootPart {
  /** Who carried it out; null where that isn't known. */
  readonly by: string | null;
  /** Whether that took both arms; if not, it was in their pack. */
  readonly inArms: boolean;
  /** What it fetches: the view lays it over the thing and has it read as that is sold. */
  readonly price: PriceTag;
}

/** One kind of loot that whoever had the mission done pays with. */
export interface Payment extends LootPart {
  /** How many pieces of it there are to see; coin is seen as handfuls instead. */
  readonly pieces: number;
}

/** Somebody who waits there for the band. */
export interface AwaitingSeen {
  readonly villagerId: string;
  /** What the player reads of them: the view lays it where they are seen. */
  readonly tag: Piece;
}

/** Whoever of Hell's customs sits at the desk there. */
export interface CustomsSeen extends AwaitingSeen {
  /** What they say to whoever comes up to them. */
  readonly asks: string;
}

/** Whoever had the mission done. */
export interface ClientSeen extends AwaitingSeen {
  /** Whether what they asked for is done, as they hear: then they pay with whatever there is to pay with. */
  readonly isServed: boolean;
  /** What they asked for, and who has it, if it was brought. */
  readonly takes: { readonly propId: string; readonly broughtBy: string | null } | null;
}

/** What the band brings home but for what the client takes there for them, who waits for it there and who of Hell's customs sees them pass, and what the player reads of what it came to, which the view lays over the chest its gold goes into. */
export interface Haul {
  readonly finds: readonly Find[];
  readonly pay: readonly Payment[];
  readonly client: ClientSeen | null;
  readonly customs: CustomsSeen | null;
  readonly sum: Piece;
}

/** What else the screen lays over the view's picture: the view keeps everybody clear of it. */
export interface PlaceAfterBattle {
  /** An empty part of the screen that ends where what the player clicks at its foot begins, and where a card stands open at its side. */
  readonly room: Place;
  /** Where it is written what came of the mission, in a corner of the picture. */
  readonly sheet: Place;
}

/** Told as the loot changes hands. */
export interface LootTold {
  /** The client says whether they pay. */
  answered(): void;
  /** One of the finds lands on the pile. */
  thrownDown(find: Find): void;
  /** So much of one kind of loot is in the chest, as what it was sold for or as the client's pay: which kind, by its place among them, and how much of all of it, from 0 to 1. */
  landed(spoil: number, share: number): void;
}

/** What befalls a fallen fighter, as it is seen. */
export interface Befalling {
  /** Resolves once it may be put into words. */
  readonly worded: Promise<void>;
  /** Resolves once there is no more to see of it: whoever got up holds again what fell from their hands. */
  readonly over: Promise<void>;
}

/**
 * One way of showing everybody who fought once a battle is over, such as in 3D before the gate of Hell: a provider,
 * chosen at the composition root. It tells nothing by itself: whoever fell lies there until it is told what became of
 * them. It acts out what it is told, each thing to its end or until the next one is asked for.
 */
export interface AfterBattleView {
  readonly piece: Piece;
  /** Resolves once everybody can be seen. */
  readonly opened: Promise<void>;
  /** Turns to a fallen fighter, who hangs between life and death until their fate is shown; resolves once somebody is with them. */
  awaitFate(fighterId: string): Promise<void>;
  /** A heart beats once, while a fate is awaited or after somebody has come through. */
  beat(): void;
  /** What befalls a fallen fighter is seen. */
  showFate(fighterId: string, fate: Fate): Befalling;
  /** Looks at everybody again. */
  lookAtAll(): void;
  /** Hell's customs ask whether there is anything to declare: whoever leads says no, and all look at the sky until that is stamped, which it says. Resolves once it is over. Only where there are customs. */
  declare(stamped: () => void): Promise<void>;
  /** Whoever had the mission done gets what they asked for and pays, or doesn't; then everybody throws what they carried out onto a pile, and it is sold. Resolves once all of its gold is in the chest. */
  bringLoot(told: LootTold): Promise<void>;
  /** These rise a level, one after another; says when each one does, and resolves once all have. */
  raiseUp(fighterIds: readonly string[], rises: (fighterId: string) => void): Promise<void>;
  /** From now on all of it goes this many times as fast as it always does. */
  hurry(times: number): void;
  /** Everything is at once as it will be in the end, with these fates; whatever was still awaited resolves. */
  finish(fates: ReadonlyMap<string, Fate>): void;
  dispose(): void;
}

/** `haul`: with no finds and no pay where they bring nothing, and then no chest either. */
export type AfterBattleViewMaker = (setting: CampSetting, fought: readonly Fought[], haul: Haul, place: PlaceAfterBattle) => AfterBattleView;
