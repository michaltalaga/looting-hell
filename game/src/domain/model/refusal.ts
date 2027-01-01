/** Why a command or a choice can't go ahead. Presentation turns these into words. */
export type Refusal =
  | { readonly code: "insufficientFunds"; readonly cost: number; readonly balance: number }
  | { readonly code: "maxLevel" }
  | { readonly code: "prerequisite"; readonly improvementId: string; readonly level: number }
  | { readonly code: "exclusive"; readonly groupId: string; readonly takenBy: string }
  | { readonly code: "capacity"; readonly needed: number; readonly free: number }
  | { readonly code: "notHireable"; readonly recruitId: string }
  | { readonly code: "notRecovering"; readonly fighterId: string }
  | { readonly code: "notHealable"; readonly fighterId: string }
  | { readonly code: "unknownFighter"; readonly fighterId: string }
  | { readonly code: "unknownImprovement"; readonly improvementId: string }
  | { readonly code: "notBuilt"; readonly improvementId: string }
  /** Nobody is in the camp yet who would have any use of it. */
  | { readonly code: "nobodyForIt"; readonly improvementId: string }
  /** Something to build it with still has to be brought out of hell. */
  | { readonly code: "lacksThing"; readonly lootId: string }
  | { readonly code: "rosterFull"; readonly capacity: number }
  | { readonly code: "wagesOwed"; readonly amount: number }
  | { readonly code: "underConstruction"; readonly improvementId: string; readonly missionsLeft: number }
  | { readonly code: "unknownMission"; readonly missionId: string }
  /** There is no such way down, or the band hasn't found it. */
  | { readonly code: "unknownWay"; readonly levelId: string }
  | { readonly code: "wayBarred"; readonly lootId: string }
  | { readonly code: "noPlaceForRelic"; readonly improvementId: string }
  /** The band is still at its opening fight, and has no home to go to. */
  | { readonly code: "noHomeYet" }
  | { readonly code: "nobodyFit" }
  | { readonly code: "wrongPhase"; readonly expected: string; readonly actual: string }
  | { readonly code: "notEligible"; readonly fighterId: string }
  | { readonly code: "emptyMuster" }
  | { readonly code: "invalidReport"; readonly reason: string }
  | { readonly code: "namelessMoment" }
  | { readonly code: "invalidAmount"; readonly amount: number }
  | { readonly code: "unknownStatus"; readonly statusId: string }
  | { readonly code: "unknownMilestone"; readonly milestoneId: string }
  | { readonly code: "takesNoWage"; readonly fighterId: string }
  | { readonly code: "fighterDead"; readonly fighterId: string };
