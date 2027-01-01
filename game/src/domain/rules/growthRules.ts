import type { CampGrowth, NeededThing, Newcomer } from "../model/growth";
import type { HomeState } from "../model/home";
import type { Refusal } from "../model/refusal";
import type { Warband } from "../model/warband";

/** What comes about in a camp while its band is away on a mission. */
export interface GrownSince {
  /** The improvement that somebody has turned up for, by id; null where nobody has. */
  readonly newcomer: string | null;
  /** The place the camp has moved on to, as the one before has no room left; null where it stays. */
  readonly site: number | null;
}

/** Somebody who can't have what they want built until they are brought a thing out of hell. */
export type InNeed = Newcomer & { readonly needs: NeededThing };

/** Answers questions about how a camp grows: who turns up in it, what they need first, and where it stands. */
export interface GrowthRules {
  /** The home as it is on the day the gate was taken: with what it begins with, and nobody else yet. */
  firstDay(home: HomeState): HomeState;
  /** How far a home has grown, told of one that stands whole too; null where camps don't grow but stand whole from the first day. */
  growthOf(home: HomeState): CampGrowth | null;
  /** Every improvement that somebody may turn up for, by id, in the order they do. */
  readonly arrivals: readonly string[];
  /** How many places the camp stands in, one after another. */
  readonly sites: number;
  /** What the end of one more mission brings to the camp of this band. */
  afterMission(home: HomeState, warband: Pick<Warband, "fighters">): GrownSince;
  /** Whether a place is the last one, where the camp has its cemetery. */
  hasCemetery(site: number): boolean;
  /** Who wants an improvement, and what they say; none for one that comes without a word. */
  newcomerFor(improvementId: string): Newcomer | undefined;
  /** Those in the camp who wait for a thing that the band hasn't brought them yet, in the order they turned up. */
  inNeed(home: HomeState, warband: Pick<Warband, "stash">): readonly InNeed[];
  /** What keeps an improvement from being begun, however much gold there is; null where nothing does. */
  barTo(improvementId: string, home: HomeState, warband: Pick<Warband, "stash">): Refusal | null;
  /** Whether one of the theme's clients, by id, may be about in the camp: nobody is who has yet to turn up, nor anybody at all before the first who does. */
  isAbout(villagerId: string, home: HomeState): boolean;
}
