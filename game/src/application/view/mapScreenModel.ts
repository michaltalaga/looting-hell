import type { MissionOfferModel } from "./missionCardModel";
import type { ActionModel, CampScreenModel } from "./viewModel";

/** The relic that opens the way to a level of hell. */
export interface KeyModel {
  readonly lootId: string;
  readonly name: string;
  /** Whether the band has it already, and only a level further up still bars the way. */
  readonly isKept: boolean;
}

/** What bars the way to a level of hell, and what would open it. */
export interface ShutModel {
  readonly barrier: string;
  readonly key: KeyModel;
  /** Why that opens it. */
  readonly why: string;
  /** Where that is to be had. */
  readonly where: string;
}

/** Somewhere in hell to go looting: what the place is, and what is going on there now. */
export interface DistrictModel {
  readonly districtId: string;
  readonly name: string;
  readonly about: string;
  readonly raid: MissionOfferModel;
  /** How dangerous that is: so many marks of so many, and the same in words. */
  readonly danger: { readonly marks: number; readonly of: number; readonly label: string };
}

export interface LevelModel {
  readonly levelId: string;
  readonly name: string;
  readonly about: string;
  /** Null for one that is open. */
  readonly shut: ShutModel | null;
  /** None of a level that is shut. */
  readonly districts: readonly DistrictModel[];
}

/** The map of hell, looked at in the camp: where to go looting, and the way back. */
export interface MapScreenModel {
  readonly kind: "map";
  /** The camp round the map. */
  readonly camp: CampScreenModel;
  readonly heading: string;
  /** From the gate down. */
  readonly levels: readonly LevelModel[];
  readonly back: ActionModel;
}
