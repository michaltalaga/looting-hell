import type { WentBack } from "./steps";
import type { BattleCourse } from "./contracts/battleReport";
import type { AbilityGrant } from "./model/abilities";
import type { AftermathRecord } from "./model/aftermath";
import type { CampaignState, FundsReason, Phase } from "./model/campaign";
import type { Fighter } from "./model/fighter";
import type { CampGrowth } from "./model/growth";
import type { Stats } from "./model/stats";

/**
 * What happens in a campaign, one fact at a time. An event says how much and what for, never from what to what, and
 * holds what came of any rule or roll (the wound dealt, the stat raised). So events alone make the campaign's state
 * (`applyEvent`), and make it again just the same after the rules or the bands have changed.
 */
export type StateEvent =
  /** A campaign's chronicle opens with it as it stood: new, or saved before campaigns had chronicles. */
  | { readonly type: "campaignOpened"; readonly campaign: CampaignState }
  | { readonly type: "fundsGained"; readonly amount: number; readonly reason: FundsReason; readonly subjectId: string | null }
  | { readonly type: "fundsSpent"; readonly amount: number; readonly reason: FundsReason; readonly subjectId: string | null }
  /** Something came home that the band keeps and doesn't sell. */
  | { readonly type: "lootKept"; readonly lootId: string; readonly amount: number }
  /** The band has so many less of something that it kept. */
  | { readonly type: "lootLost"; readonly lootId: string; readonly amount: number }
  /** A mission counts as done, though no battle did it. */
  | { readonly type: "missionDone"; readonly missionId: string }
  /** A mission counts as if the band had never done it. */
  | { readonly type: "missionUndone"; readonly missionId: string }
  /** The way down to a level of hell was opened, for good. */
  | { readonly type: "wayOpened"; readonly levelId: string }
  /** A way down that was open is shut again, as no player ever has it. */
  | { readonly type: "wayShut"; readonly levelId: string }
  /** With a battle's end these drolleries are there by chance, and no others. */
  | { readonly type: "drolleriesTurnedUp"; readonly drolleryIds: readonly string[] }
  /** An admin has a drollery there until they switch it off again. */
  | { readonly type: "drollerySwitchedOn"; readonly drolleryId: string }
  /** An admin has a drollery gone, however it came to be there. */
  | { readonly type: "drollerySwitchedOff"; readonly drolleryId: string }
  | { readonly type: "fighterHired"; readonly fighter: Fighter }
  | { readonly type: "fighterHealed"; readonly fighterId: string }
  /** A recovering fighter sat out so many missions of their wound; ready again once none are left. */
  | { readonly type: "fighterMended"; readonly fighterId: string; readonly missions: number }
  | { readonly type: "fighterWounded"; readonly fighterId: string; readonly injuryId: string; readonly battlesToMiss: number }
  /** A wound that stays, and what it does to one of the fighter's numbers. */
  | { readonly type: "fighterScarred"; readonly fighterId: string; readonly injuryId: string; readonly statId: string; readonly amount: number }
  /** A lasting wound is gone as if it had never been, and what it took from one of the fighter's numbers is back. */
  | { readonly type: "fighterUnscarred"; readonly fighterId: string; readonly injuryId: string; readonly statId: string; readonly amount: number }
  /** A fighter is dead: no longer of the band, which remembers them. */
  | { readonly type: "fighterDied"; readonly fighterId: string }
  /** A dead fighter is alive again and back in the band, as they were when they died. */
  | { readonly type: "fighterRaised"; readonly fighterId: string }
  /** The bearers brought home one of the enemy's wounded in place of a fighter, who was put to bed in hell. */
  | { readonly type: "fighterSwapped"; readonly fighterId: string; readonly foe: string }
  /** A fighter who lay in hell is home again, and whoever lay in their bed is gone. */
  | { readonly type: "fighterFetched"; readonly fighterId: string }
  | { readonly type: "experienceGained"; readonly fighterId: string; readonly amount: number }
  | { readonly type: "levelGained"; readonly fighterId: string; readonly statId: string; readonly amount: number }
  /** A fighter takes a dead leader's place, with the leader's abilities they lacked. */
  | { readonly type: "leaderSucceeded"; readonly newLeaderId: string; readonly leadsAs: string; readonly abilities: readonly AbilityGrant[] }
  /** A fighter leads in another's place no more, and has no use of the leader's abilities they had with it. */
  | { readonly type: "leaderSteppedDown"; readonly fighterId: string; readonly abilities: readonly AbilityGrant[] }
  /** What a fighter is owed after the pay; nothing once all is paid. */
  | { readonly type: "wagesOwed"; readonly fighterId: string; readonly amount: number }
  /** A fighter's type was changed in the game's content, and they with it; `gains` is what they gained and lost themselves. Where levels go by another rule since, they have so many `advances` by it now. */
  | { readonly type: "fighterUpdated"; readonly fighterId: string; readonly stats: Stats; readonly gains: Stats; readonly advances?: number; readonly grownBy?: string; readonly equipment: readonly string[]; readonly abilities: readonly AbilityGrant[] }
  | { readonly type: "improvementRaised"; readonly improvementId: string; readonly level: number; readonly missionsToBuild: number }
  | { readonly type: "improvementLowered"; readonly improvementId: string; readonly level: number }
  /** An improvement is gone, every level of it. What it sold for, if anything, is gained beside it. */
  | { readonly type: "improvementRemoved"; readonly improvementId: string }
  /** A mission's worth of work was done on a level under way. */
  | { readonly type: "improvementBuilt"; readonly improvementId: string; readonly missionsLeft: number }
  | { readonly type: "improvementFinished"; readonly improvementId: string; readonly level: number }
  /** Somebody turned up in the camp who wants an improvement built. */
  | { readonly type: "newcomerArrived"; readonly improvementId: string }
  /** The camp went on to another of its places down the road. Those dead named with it, as it came to its cemetery, stay in their graves by the gate for good. */
  | { readonly type: "campMoved"; readonly site: number; readonly leftAtGate?: readonly string[] }
  /** An admin has the camp grown so far and no further; whole where it doesn't say. */
  | { readonly type: "growthSet"; readonly growth: CampGrowth | null }
  | { readonly type: "missionChosen"; readonly missionId: string }
  | { readonly type: "musterChanged"; readonly selection: readonly string[] }
  /** The team sets out, with the dice as they lay, so the same battle can be fought again. */
  | { readonly type: "battleJoined"; readonly missionId: string | null; readonly dice: number }
  | { readonly type: "battleRecorded"; readonly aftermath: AftermathRecord }
  /** How the battle recorded with it went, blow by blow. It changes nothing of the campaign: it is kept for the statistics. */
  | { readonly type: "battleFought"; readonly course: BattleCourse }
  /** The band is home from its missions: what fell due since the last ledger is paid from the new one. */
  | { readonly type: "ledgerOpened" }
  | { readonly type: "phaseChanged"; readonly phase: Phase }
  /** The player keeps this moment under a name, to come back to. */
  | { readonly type: "momentKept"; readonly name: string };

/** Facts the campaign announces after a change. Anything may listen; nothing may change them. */
export type DomainEvent = StateEvent | WentBack;

export type DomainEventType = DomainEvent["type"];
