import type { Phase } from "./model/campaign";

/** Facts the campaign announces after a change. Anything may listen; nothing may change them. */
export type DomainEvent =
  | { readonly type: "fighterHired"; readonly fighterId: string; readonly cost: number }
  | { readonly type: "fighterHealed"; readonly fighterId: string; readonly cost: number }
  | { readonly type: "fighterDied"; readonly fighterId: string }
  | { readonly type: "leaderSucceeded"; readonly newLeaderId: string }
  | {
    readonly type: "improvementRaised";
    readonly improvementId: string;
    readonly level: number;
    readonly cost: number;
  }
  | { readonly type: "improvementLowered"; readonly improvementId: string; readonly level: number }
  | { readonly type: "upkeepCharged"; readonly amount: number }
  | { readonly type: "missionChosen"; readonly missionId: string }
  | { readonly type: "improvementFinished"; readonly improvementId: string; readonly level: number }
  | { readonly type: "fundsGranted"; readonly amount: number }
  | { readonly type: "battleRecorded"; readonly reportId: string; readonly fundsGained: number }
  | { readonly type: "musterChanged"; readonly selection: readonly string[] }
  | { readonly type: "phaseChanged"; readonly phase: Phase };

export type DomainEventType = DomainEvent["type"];
