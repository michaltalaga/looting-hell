import type { ActionModel, BadgeModel } from "./viewModel";

/** One group of a mission's guards, as a scout counted them. */
export interface GuardGroupModel {
  readonly name: string;
  readonly count: number;
}

/** Which mission it is, and what it is called. */
export interface MissionNameModel {
  readonly missionId: string;
  readonly name: string;
  /** Which print its sheet has, by name; the mission's own when left out. */
  readonly print?: string;
}

/** A mission: what it pays and who guards it, as much as is known. */
export interface MissionCardModel extends MissionNameModel {
  readonly description: string;
  /** What it pays on success, roughly: "25–40 gold", a relic's name; or what there is to be carried out, "about 60 gold". */
  readonly reward: readonly string[];
  /** Who guards it: a rough word from the road, or a scout's count. */
  readonly guards: string;
  /** Each group of guards, once scouted; null while only a rough word is known. */
  readonly guardGroups: readonly GuardGroupModel[] | null;
  readonly intel: BadgeModel;
  /** Who has it done, and what they pay for; null where nobody asked for it. */
  readonly client: string | null;
  /** That what it pays opens the way further down into hell, as a sentence; null where it doesn't, or nobody knows. */
  readonly opens: string | null;
}

/** A mission on offer, to be taken. */
export interface MissionOfferModel extends MissionCardModel {
  /** Takes it on, to pick who goes. */
  readonly action: ActionModel;
}
