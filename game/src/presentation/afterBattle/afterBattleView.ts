import type { FigureModel } from "../../application/view/figureModel";
import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import type { TagOver } from "../ui/parts/tagOver";
import type { Piece } from "../ui/piece";
import type { Place } from "../ui/place";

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

/** What else the screen lays over the view's picture: the view keeps everybody clear of it. */
export interface PlaceAfterBattle {
  /** An empty part of the screen that ends where what the player clicks at its foot begins, and where a card stands open at its side. */
  readonly room: Place;
  /** Where it is written what came of the mission, in a corner of the picture. */
  readonly sheet: Place;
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
  /** Whoever is anywhere else, such as beside a fallen comrade, goes back to their place. */
  goBack(): void;
  /** These rise a level, one after another; says when each one does, and resolves once all have. */
  raiseUp(fighterIds: readonly string[], rises: (fighterId: string) => void): Promise<void>;
  /** From now on all of it goes this many times as fast as it always does. */
  hurry(times: number): void;
  /** Everything is at once as it will be in the end, with these fates; whatever was still awaited resolves. */
  finish(fates: ReadonlyMap<string, Fate>): void;
  dispose(): void;
}

export type AfterBattleViewMaker = (setting: CampSetting, fought: readonly Fought[], place: PlaceAfterBattle) => AfterBattleView;
