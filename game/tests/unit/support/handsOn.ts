import type { CampPose } from "../../../src/presentation/camp/people/campPose";
import { Vector3 } from "../../../src/presentation/space/vector3";
import type { DrawnBand } from "./solids";

const HANDS = ["socket_hand_r", "socket_hand_l"];

/** How far the hollow of either hand is from what somebody has both arms round, wherever that is drawn, in metres; null for whoever has nothing there. */
export function handsOffIt(drawn: DrawnBand, pose: CampPose): number | null {
  const thing = pose.held.find(({ part }) => part.fitted === "hugged");
  if (!thing) return null;
  const points = drawn.pointsOf(thing);
  const row = pose.body.rows.read(pose.row);
  return Math.max(...HANDS.map((hand) => {
    const at = pose.body.rows.socketOf(row, hand)!.multiply(pose.placement).getTranslation();
    return Math.min(...points.map((point) => Vector3.Distance(point, at)));
  }));
}
