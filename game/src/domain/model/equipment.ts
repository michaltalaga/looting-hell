import type { AbilityGrant } from "./abilities";

export interface EquipmentDefinition {
  readonly id: string;
  readonly name: string;
  /** Abilities a fighter carrying this item brings into battle. */
  readonly abilities?: readonly AbilityGrant[];
}
