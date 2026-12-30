import type { Happening } from "../../../domain/battle/retold";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { Fall } from "../../../domain/rules/deaths";

/** What was done no more rounds than this before a death may have led to it. */
const ROUNDS_THAT_COUNT = 1;

/** A fact of this type, one of several types at once among them. */
type Fact<Type extends TacticalFact["type"], Any = TacticalFact> = Any extends { readonly type: infer Types } ? (Type extends Types ? Any : never) : never;

/** Everything of one kind that had happened in the battle by then, in order. */
export function allOf<Type extends TacticalFact["type"]>({ past }: Fall, type: Type): readonly (Happening & { readonly event: Fact<Type> })[] {
  return past.filter((happening): happening is Happening & { readonly event: Fact<Type> } => happening.event.type === type);
}

/** Whether something happened right before a death: in the round of it, or the one before. */
export function justBefore({ battle }: Fall, { before }: Happening): boolean {
  return before.round >= battle.round - ROUNDS_THAT_COUNT;
}
