import type { MissionOfferModel } from "./missionCardModel";
import type { ActionModel, CampScreenModel } from "./viewModel";

/** The relic that opens the way further down into hell. */
export interface KeyModel {
  readonly lootId: string;
  readonly name: string;
  readonly isKept: boolean;
}

/** The way further down, once the band has found it: what bars it, and what opens it. */
export interface WayDownModel {
  readonly heading: string;
  readonly barrier: string;
  readonly key: KeyModel;
  /** Why that opens it. */
  readonly why: string;
  /** Where that is to be had; null once the band keeps it. */
  readonly where: string | null;
  /** Opens it for good; can't be done without the relic. */
  readonly open: ActionModel;
}

/** What lies below the deepest level that the band gets into: nothing is told of it, but of the way there. */
export interface BelowModel {
  /** The level it is, known by this alone. */
  readonly levelId: string;
  /** Null until the band has found one. */
  readonly way: WayDownModel | null;
  /** How a way is found, for a band that hasn't. */
  readonly unknown: { readonly heading: string; readonly about: string };
}

/** Somewhere in hell to go looting: what the place is, and what is going on there now. */
export interface DistrictModel {
  readonly districtId: string;
  readonly name: string;
  readonly about: string;
  readonly raid: MissionOfferModel;
  /** What is to be had there that somebody in the camp waits for; null where there is nothing. */
  readonly sought: { readonly lootId: string; readonly name: string } | null;
  /** How dangerous that is: so many marks of so many, and the same in words. */
  readonly danger: { readonly marks: number; readonly of: number; readonly label: string };
}

/** A level of hell that the band gets into. */
export interface LevelModel {
  readonly levelId: string;
  readonly name: string;
  readonly about: string;
  readonly districts: readonly DistrictModel[];
}

/** The map of hell, looked at in the camp: where to go looting, and the way back. */
export interface MapScreenModel {
  readonly kind: "map";
  /** The camp round the map. */
  readonly camp: CampScreenModel;
  readonly heading: string;
  /** Those the band gets into, from the gate down. */
  readonly levels: readonly LevelModel[];
  /** Null at the bottom of hell. */
  readonly below: BelowModel | null;
  readonly back: ActionModel;
}
