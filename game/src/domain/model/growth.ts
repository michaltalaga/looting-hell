/** What somebody in the camp needs brought out of hell before anything can be built for them. */
export interface NeededThing {
  /** The loot it is, by id: one that the band keeps. */
  readonly lootId: string;
  /** The district of hell where there is one, by id. */
  readonly districtId: string;
  /** How the board of missions tells of it. */
  readonly errand: { readonly name: string; readonly description: string };
}

/** Somebody who turns up in the camp one day and wants an improvement built: until then there is no word of it. */
export interface Newcomer {
  readonly improvementId: string;
  /** Who it is, by the id of one of the theme's clients. */
  readonly villager: string;
  /** What they say as they turn up, and whenever they are asked while they wait. */
  readonly asks: string;
  /** None: gold is all it takes. */
  readonly needs?: NeededThing;
  /** Whether the wounded are their business: while somebody of the band is, they turn up before whoever's turn it is. */
  readonly healsWounded?: boolean;
}

/** One of the places on the road where the camp stands for a while. */
export interface Campsite {
  /** The improvements it has room for, those still to be built among them; no end of them where it doesn't say, as in the last one. */
  readonly holds?: number;
}

/** How a camp grows from the day the gate of hell was taken. Content, as data. */
export interface GrowthPlan {
  /** The warband types whose camp grows so, by id; none listed means every one. The camp of any other stands whole from the first day. */
  readonly warbands?: readonly string[];
  /** Where it stands, one place after another, the one at the gate first. */
  readonly sites: readonly Campsite[];
  /** Who turns up, in this order. An improvement that none of them wants comes after theirs, without a word. */
  readonly newcomers: readonly Newcomer[];
  /** While so many wait for what they want built, nobody else turns up, so there is a choice of whom to help but never a crowd. */
  readonly mostWaiting: number;
}

/** How far the camp of a band has grown. */
export interface CampGrowth {
  /** The improvements that somebody is there for, by id, in the order they turned up; those it began with first. While there are none the band has no camp yet, and only stands before the gate. */
  readonly here: readonly string[];
  /** How many battles the band had fought when the last of them turned up; it doesn't say before anybody has. */
  readonly lastCame?: number;
  /** Which of its places it stands in, counted from the gate. */
  readonly site: number;
  /** Those of the dead, by id, who lie by the gate since before the camp came to its cemetery; until it has come there all of them do, and it doesn't say. */
  readonly leftAtGate?: readonly string[];
}
