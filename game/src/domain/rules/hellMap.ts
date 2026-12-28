import type { HellBarrier, HellDistrict, HellLevel } from "../model/hell";
import type { MissionDefinition } from "../model/mission";
import type { Warband } from "../model/warband";

/** A district as a band finds it now: what is going on there. */
export interface DistrictNow {
  readonly district: HellDistrict;
  readonly raid: MissionDefinition;
}

/** A level that a band gets into, as it finds it now. */
export interface LevelNow {
  readonly level: HellLevel;
  readonly districts: readonly DistrictNow[];
}

/** The way from the deepest level a band gets into to the next one. */
export interface WayDown {
  readonly levelId: string;
  readonly barrier: HellBarrier;
  /** Whether the band knows where it is, and so what bars it. */
  readonly isFound: boolean;
  /** Whether it keeps the relic that opens it. */
  readonly canOpen: boolean;
}

/** Hell as far as a band knows it. */
export interface HellNow {
  /** The levels it gets into, from the gate down. */
  readonly levels: readonly LevelNow[];
  /** Null at the bottom of hell. */
  readonly below: WayDown | null;
}

/** Where in hell a band may go looting, what goes on there between its missions, and how it gets further down. */
export interface HellMap {
  knownTo(warband: Warband): HellNow;
}
