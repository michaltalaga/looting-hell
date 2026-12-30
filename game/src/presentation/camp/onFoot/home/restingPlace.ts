import type { Room } from "../../../battle/room/room";
import type { Route } from "../carrying";
import type { From } from "../routes";
import type { SettingDown } from "../settingDown/settingDown";
import type { Obstacle } from "../wayRound";
import type { Homecomer } from "./comers";
import type { Brought } from "./trips";

/** The place somebody is brought home to: their very own bed or grave. */
export interface RestingPlace {
  /** What kind of place it is. Those bound for the same kind go there one after another. */
  readonly kind: PlaceKind;
  /** Whether they are dead, and lie limp on their way. */
  readonly isForTheDead: boolean;
  /** How they are set down there. */
  readonly setDown: SettingDown;
  /** Which way a stretcher goes there: round what stands in the camp, with so many `before` it still bound for the same kind of place, from the gate of Hell or from where it has come to. */
  wayThere(around: readonly Obstacle[], before: number, from: From): Route;
  /** Whether it is ready for them: whoever is brought waits on the way until it is. */
  readonly isReady: boolean;
  /** The stretcher is where it is to stay: whoever is to do something with them there is called. */
  hasCome(): void;
  /** It stands on the ground. */
  isSetDown(): void;
  /** What is done there with those who carried them standing by goes on by so many seconds; says whether that is over, so that they may go. */
  attend(seconds: number): boolean;
  /** Those who carried them go: whoever did something there goes too. */
  isLeft(): void;
  /** Once those are gone: whether they lie there for good, so that the next may be brought, and whether nothing at all is left to do there. */
  readonly isTheirs: boolean;
  readonly isDone: boolean;
  /** Whether the stretcher they lie on is still to be seen there, and whether it stays there after all is done. */
  readonly showsStretcher: boolean;
  readonly keepsStretcher: boolean;
}

/** A kind of place that those who fell are brought home to, with whatever goes on there and whoever helps with it. A new kind is one of these, and `Homecoming` is given it. */
export interface PlaceKind {
  /** The place somebody is bound for; null for whoever is bound for one of another kind. */
  placeOf(brought: Brought): RestingPlace | null;
  /** Whether anybody has still something to do there. */
  readonly isGoingOn: boolean;
  /** The room that what is left standing about there takes. */
  readonly rooms: readonly Room[];
  /** More are to be brought home now, wherever to. */
  moreAreBrought(): void;
  /** Some no longer are: whoever helps here goes back to where they belong, unless they are needed again. */
  fewerAreBrought(): void;
  /** These are being brought home now, wherever to, and have come so far. */
  see(comers: readonly Homecomer[]): void;
  /** Lets so many seconds pass. */
  pass(seconds: number): void;
  /** Has all of it be over at once, and whoever helps here be where they belong. */
  end(): void;
}
