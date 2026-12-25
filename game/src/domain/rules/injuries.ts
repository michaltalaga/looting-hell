import type { StateEvent } from "../events";
import type { Fighter } from "../model/fighter";
import type { StatDefinition } from "../model/stats";
import { roomFor } from "../model/stats";
import type { InjuryDefinition } from "./ruleset";

/** What an injury does to a fighter: nothing, where they walk it off. */
export function injured(fighter: Fighter, { id: injuryId, outcome }: InjuryDefinition, stats: readonly StatDefinition[]): StateEvent[] {
  const fighterId = fighter.id;
  switch (outcome.kind) {
    case "dead":
      return [{ type: "fighterDied", fighterId }];
    case "recovered":
      return [];
    case "missBattles":
      return [{ type: "fighterWounded", fighterId, injuryId, battlesToMiss: outcome.battles }];
    case "lasting":
      return [{ type: "fighterScarred", fighterId, injuryId, statId: outcome.statId, amount: roomFor(fighter.stats, statOf(stats, outcome.statId), outcome.amount) }];
  }
}

/** What it takes to rid a fighter of an injury they have, as if it had never been: nothing, where they can't be. */
export function uninjured(fighter: Fighter, { id: injuryId, outcome }: InjuryDefinition, stats: readonly StatDefinition[]): StateEvent[] {
  const fighterId = fighter.id;
  switch (outcome.kind) {
    case "dead":
    case "recovered":
      return [];
    case "missBattles":
      return [{ type: "fighterHealed", fighterId }];
    case "lasting":
      return [{ type: "fighterUnscarred", fighterId, injuryId, statId: outcome.statId, amount: roomFor(fighter.stats, statOf(stats, outcome.statId), -outcome.amount) }];
  }
}

function statOf(stats: readonly StatDefinition[], statId: string): StatDefinition {
  const definition = stats.find((stat) => stat.id === statId);
  if (!definition) throw new Error(`Injury refers to unknown stat "${statId}"`);
  return definition;
}
