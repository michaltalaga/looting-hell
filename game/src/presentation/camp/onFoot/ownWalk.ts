import type { Gait } from "../../battle/babylon/footwork";
import { fractionOf } from "../../battle/fraction";

/** How many times as many steps as others somebody takes in the same time, at the fewest and at the most. */
const QUICKER = { from: 0.92, to: 1.16 } as const;
/** How far an arm swings, as a share of what the walk has it do, at the least and at the most. */
const SWINGS = { from: 0.3, to: 1 } as const;
/** What a name is turned into how each arm swings by, so that neither has anything to do with the other, nor with how quick the steps are. */
const SECTIONS = { left: 0x3c6ef372, right: 0xa54ff53a } as const;

/** How far each of somebody's arms swings as they walk, as a share of what the walk has it do. */
export type ArmSwing = Readonly<Record<"left" | "right", number>>;

const between = ({ from, to }: { readonly from: number; readonly to: number }, share: number): number => from + (to - from) * share;

/**
 * How somebody walks where people take so many rounds of steps a second: some take quicker and shorter steps than others,
 * or two who once are in step would stay so. All get as far with them, so nobody catches up with whoever goes before them.
 */
export function ownGait(id: string, rounds: number): Pick<Gait, "rounds" | "length"> {
  const quicker = between(QUICKER, fractionOf(id));
  return { rounds: rounds * quicker, length: 1 / quicker };
}

/** How far somebody swings their arms as they walk, always the same: few swing both alike. */
export const armSwingOf = (id: string): ArmSwing => ({ left: between(SWINGS, fractionOf(id, SECTIONS.left)), right: between(SWINGS, fractionOf(id, SECTIONS.right)) });
