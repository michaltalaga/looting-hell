import type { Ailment, AilmentKind } from "../../../../domain/battle/ailments";
import type { BattleFighter } from "../../../../domain/battle/battleState";
import { plural } from "../../../presenters/words";
import type { AilShown } from "../../../view/battle/battlePicture";

type Words = (ailment: Ailment) => AilShown;

const PERCENT = 100;
/** What each point of skill comes to when it is told, in percent of the blows. */
const PERCENT_A_POINT = 10;

/** What is said of each thing a blow leaves somebody with; nothing of what only matters to whoever would strike them so again. */
const WORDS: Readonly<Record<AilmentKind, Words | null>> = {
  stunned: () => ({ kind: "stunned", name: "Stunned", tells: "They lose their next turn.", isPlain: true }),
  steady: null,
  bleeding: ({ amount = 0, rounds = 1 }) => ({ kind: "bleeding", name: "Bleeding", tells: `They lose ${amount} HP as each round ends, ${plural(rounds, "time", "times")} more.`, isPlain: true }),
  lamed: ({ amount = 0 }) => ({ kind: "lamed", name: "Hit in the leg", tells: `They get only ${Math.round(amount * PERCENT)}% as far in their next turn.`, isPlain: true }),
  numb: ({ amount = 0 }) => ({ kind: "numb", name: "Sore knuckles", tells: `They have ${Math.round(amount * PERCENT_A_POINT)}% less chance to hit in their next turn.`, isPlain: true }),
};

const NOT_LOADED: AilShown = { kind: "unloaded", name: "Not loaded", tells: "They have to load before the next shot, which takes action points.", isPlain: false };
const NOTHING: readonly never[] = [];

/** What is wrong with a fighter in a fight, as it is shown over their head. */
export function ailsShown({ ails, unloaded }: BattleFighter): readonly AilShown[] {
  if (!ails && !unloaded) return NOTHING;
  return [...(ails ?? []).flatMap((ailment) => WORDS[ailment.kind]?.(ailment) ?? []), ...(unloaded ? [NOT_LOADED] : [])];
}
