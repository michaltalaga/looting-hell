import type { Footprint } from "../../../domain/battle/footprint";
import { distanceToWay, roomWithin } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import type { Level } from "../../../domain/battle/storeys";
import { flightAt, isOnFloor, levelOf } from "../../../domain/battle/storeys";
import { placementOf } from "../../figures/placement";
import { Matrix } from "../../space/matrix";
import type { FightingGround } from "./crowdPlace";
import type { Fall } from "./falls";

/** What somebody has come for takes up a square of this side at most as it lies there, in metres. */
const SMALL = 0.75;

/**
 * What somebody who fell lies on: the ground of the board, a floor of a house or its stairs. Where things come to lie there is
 * worked out as if it were level and as high as the board, and then taken onto it (`onto`).
 */
export class LyingGround {
  readonly level: Level;
  /** The matrix that takes there what was laid out on level ground. */
  readonly onto: Matrix;
  /** Nothing lies beside this: the stairs, or the floor of a house. */
  private readonly within: Footprint | undefined;
  /** What stands there, and houses whose walls whatever fell outside is not to come through. */
  private readonly solid: readonly Footprint[];

  constructor({ obstacles, floors, stairs, things = [] }: FightingGround, at: Point, { thrown, rise }: Fall) {
    this.level = levelOf(at);
    const flight = flightAt(stairs, at);
    const floor = floors.find((one) => isOnFloor(one, at));
    this.within = flight ?? floor;
    // Stairs count as closed ground themselves, but not for what falls on them.
    const closed = flight ? [] : [...obstacles.flatMap(({ footing }) => footing ?? []), ...things.map((at) => ({ at, width: SMALL, depth: SMALL, turn: 0 })), ...floors.filter((one) => one !== floor)];
    this.solid = closed.filter((ground) => levelOf(ground.at) === this.level).map((ground) => ({ ...ground, at: { x: ground.at.x, z: ground.at.z } }));
    const lies = { x: at.x + thrown.x, y: heightOf(at) + thrown.x * rise.x + thrown.z * rise.z, z: at.z + thrown.z };
    this.onto = placementOf(0, { x: -lies.x, z: -lies.z }).multiply(placementOf(0, lies, rise));
  }

  /** How far something long that lies from one spot to another is from the nearest place where nothing can lie, in metres: 0 or less where it reaches into one. */
  freeBeside(from: Point, to: Point): number {
    const inside = this.within ? [from, to].map((end) => roomWithin(this.within as Footprint, end)) : [];
    return Math.min(...inside, ...this.solid.map((ground) => distanceToWay(ground, from, to)));
  }
}
