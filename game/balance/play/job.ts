import type { Change } from "../changes/change.ts";
import type { Practice } from "../player/practice.ts";

/** One mission fought by a band made up for it, to learn how strong its fighters are and what comes of the mission. It may be any the game has. */
export interface MissionJob {
  readonly kind: "mission";
  readonly changes: readonly Change[];
  readonly warbandId: string;
  readonly missionId: string;
  /** Who goes, by the type of fighter each is. */
  readonly team: readonly string[];
  /** How much experience each of them has, and the levels that come with it; none: they are new to the trade. */
  readonly experience?: number;
  readonly seed: number;
}

/** A whole campaign, from the band as it starts for so many missions, or until it can't go on. */
export interface CampaignJob {
  readonly kind: "campaign";
  readonly changes: readonly Change[];
  readonly warbandId: string;
  readonly styleId: string;
  /** The type of fighter the band makes do without, from beginning to end; null when it may have anybody. */
  readonly without: string | null;
  /** What the player has learned of the game before. */
  readonly practice: Practice;
  readonly missions: number;
  readonly seed: number;
}

/** Something to play, all of it plain data, so that it can be played anywhere: on another thread, or in a browser. The same job always comes to the same tale. */
export type Job = MissionJob | CampaignJob;

/** What a fighter of a team did and what became of them. */
export interface FighterTale {
  readonly typeId: string;
  readonly fell: boolean;
  readonly died: boolean;
  readonly felled: number;
}

/** Gold gained by, or spent on, each thing, by the name the campaign has for it: what was spent is negative. */
export type Gold = Readonly<Record<string, number>>;

/** How one mission went, from setting out until everybody at home was paid. */
export interface MissionTale {
  readonly missionId: string;
  readonly isWon: boolean;
  /** Whether what they went there for is done too, as it isn't where the guards were beaten and it was left there. */
  readonly isDone: boolean;
  readonly rounds: number;
  readonly team: readonly FighterTale[];
  /** What it brought and cost until everybody at home was paid, by what for, as the campaign names it: spending is negative. */
  readonly gold: Gold;
  /** What it would cost to have all of the team who were hurt healed. */
  readonly healing: number;
}

/** How the band stood as it came home from a mission, before it spent anything, and what it did at home. */
export interface HomeTale {
  readonly funds: number;
  readonly owed: number;
  readonly fighters: number;
  /** Those of them who can't go on a mission. */
  readonly hurt: number;
  /** Who was hired and what was built, by what it is. */
  readonly hired: readonly string[];
  readonly raised: readonly string[];
  /** What was spent there, and got for what was sold. */
  readonly gold: Gold;
  /** What was left to buy once the player had bought all they wanted: the dearest of it, and the gold there was for it then. Null when there was nothing left. */
  readonly stillToBuy: { readonly price: number; readonly funds: number } | null;
}

/** A mission of a campaign, with what was done at home before it. */
export interface CampaignMission extends MissionTale {
  readonly home: HomeTale;
  /** How likely the player thought they were to win it. */
  readonly expected: number;
}

export interface CampaignTale {
  readonly missions: readonly CampaignMission[];
  /** Whether it ended before its time, as nobody could go on a mission any more nor was there the gold to change that. */
  readonly isStuck: boolean;
}

/** What each kind of job comes to. */
export interface Tales {
  readonly mission: MissionTale;
  readonly campaign: CampaignTale;
}
export type TaleOf<J extends Job> = Tales[J["kind"]];
