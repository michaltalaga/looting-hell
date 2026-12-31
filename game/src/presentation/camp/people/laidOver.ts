import type { Body, ClipRows } from "../../figures/body";
import type { HeldBody } from "../../figures/bodyRows";
import { mixInto } from "../../figures/bodyRows";
import { heldAt } from "../../figures/standing";
import type { ArmSwing } from "../onFoot/ownWalk";
import type { Pose } from "../road/poses";
import { swingArms } from "./armSwing";

/** A move of a figure: the body that has it, and where its frames are. */
export interface Move {
  readonly body: Body;
  readonly rows: ClipRows;
}

/** The move whose arms everybody swings in their own way. */
const WALK = "walk";

/** Holds a body as the moves laid over a pose have it, one after another; those not ready yet are left out. Whoever walks swings their arms as far as is said, or else as far as the walk does. */
export function layOver(held: HeldBody, body: Body, { over = [] }: Pose, moveOf: (clip: string) => Move | null, swing?: ArmSwing): void {
  for (const { clip, at, share, keeps, only } of over) {
    const move = moveOf(clip);
    if (!move || share <= 0) continue;
    const swings = clip === WALK && swing;
    const under = (keeps || only || swings) && held.slice();
    mixInto(held, move.body.rows.read(heldAt([move.rows], at)), share);
    if (under && keeps) body.rows.lendLimb(keeps, under, held);
    if (under && only) {
      body.rows.lendLimb(only, held, under);
      held.set(under);
    }
    if (under && swings) swingArms(held, under, move, swings);
  }
}
