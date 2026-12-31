import type { Room } from "../../battle/room/room";
import { roomOf } from "../../battle/room/room";
import type { Body } from "../../figures/body";
import { bodyPointsOf } from "../../figures/bodyPoints";
import type { HeldBody } from "../../figures/bodyRows";
import { heldAt } from "../../figures/standing";
import type { Matrix } from "../../space/matrix";
import { spotIn } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { Pose } from "../road/poses";
import type { Move } from "./laidOver";
import { layOver } from "./laidOver";

/** A pose that isn't held still is looked at this many times on its way through its move. */
const LOOKS = 6;
/** What of a body is its hands, with the forearms that bring them there. */
const HANDS = /^(lowerarm|hand|thumb|index|middle|ring|pinky)_/;

/** A thing a figure holds: in which poses, at which bone, and its corners as it is held there. */
export interface Holding {
  readonly isHeldIn: (pose: Pose) => boolean;
  readonly bone: string;
  readonly corners: readonly Vector3[];
}

/** What there is of a figure to measure. */
export interface Measurable {
  readonly show: readonly string[];
  readonly holds: readonly Holding[];
  readonly moveOf: (clip: string) => Move | null;
  /** How many times as large it is as it is made; none: as large. */
  readonly size?: number | undefined;
}

/**
 * The room a figure takes in all of these poses taken together, clothes and what it holds with it, in metres off the
 * middle of its feet; null until its moves are ready. It is measured on the model as it is drawn, so a new body, garment,
 * weapon or move needs nothing said about how large it is. `but` hands: they are to touch something, and are left out
 * with what they hold.
 */
export function figureRoom({ show, holds, moveOf, size = 1 }: Measurable, poses: readonly Pose[], but?: "hands"): Room | null {
  const shown = poses.flatMap((pose): readonly { readonly body: Body; readonly held: HeldBody; readonly pose: Pose }[] => {
    const move = moveOf(pose.clip);
    if (!move) return [];
    const { body, rows } = move;
    const moments = pose.at === undefined ? Array.from({ length: LOOKS }, (_, look) => look / LOOKS) : [pose.at];
    return moments.map((at) => {
      const held = body.rows.read(heldAt([rows], at));
      layOver(held, body, pose, moveOf);
      return { body, held, pose };
    });
  });
  if (shown.length === 0) return null;
  const flesh = shown.flatMap(({ body, held }) => bodyPointsOf(body, show, but && HANDS).as(held));
  // What is held is measured apart: a sword that stands out makes nobody as wide as it is long.
  const things = (but ? [] : holds).map(({ isHeldIn, bone, corners }) =>
    shown.flatMap(({ body, held, pose }) => {
      const hand = isHeldIn(pose) ? body.rows.socketOf(held, bone) : null;
      return hand ? placed(corners, hand) : [];
    })
  );
  return [flesh, ...things].flatMap((points) => roomOf(size === 1 ? points : points.map((metres) => metres * size)));
}

function placed(corners: readonly Vector3[], hand: Matrix): readonly number[] {
  return corners.flatMap((corner) => spotIn(corner, hand).asArray());
}
