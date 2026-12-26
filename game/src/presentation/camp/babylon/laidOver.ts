import { mixInto } from "../../battle/babylon/bodyRows";
import type { HeldBody } from "../../battle/babylon/bodyRows";
import type { BakedBody, ClipRows } from "../../battle/babylon/bakedBody";
import { heldAt } from "../../battle/babylon/standing";
import type { Pose } from "../road/poses";

/** A move of a figure: the body that has it, and where its frames are. */
export interface Move {
  readonly body: BakedBody;
  readonly rows: ClipRows;
}

/** Holds a body as the moves laid over a pose have it, one after another; those not ready yet are left out. */
export function layOver(held: HeldBody, body: BakedBody, { over = [] }: Pose, moveOf: (clip: string) => Move | null): void {
  for (const { clip, at, share, keeps } of over) {
    const move = moveOf(clip);
    if (!move || share <= 0) continue;
    const under = keeps && held.slice();
    mixInto(held, move.body.rows.read(heldAt([move.rows], at)), share);
    if (under) body.rows.lendLimb(keeps, under, held);
  }
}
