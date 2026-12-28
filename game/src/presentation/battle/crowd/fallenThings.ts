import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { Point } from "../../../domain/battle/point";
import type { Level } from "../../../domain/battle/storeys";
import { eased, shareOf } from "../../../domain/shares";
import type { Body, ClipRows } from "../../figures/body";
import { bodyPointsOf } from "../../figures/bodyPoints";
import { roomOfHeld } from "../../figures/heldModel";
import type { InHand } from "../../figures/heldModels";
import { socketAt } from "../../figures/heldModels";
import { laidFlat } from "../../figures/laidFlat";
import { placementOf } from "../../figures/placement";
import { Matrix, spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import type { FighterFigure, HeldPart } from "../fighterFigure";
import type { Room } from "../room/room";
import { between, roomAt, roomOf, roundRoom } from "../room/room";
import type { CrowdModels } from "./crowdModels";
import type { FightingGround } from "./crowdPlace";
import type { Fall } from "./falls";
import { LyingGround } from "./lyingGround";

const FLOATS_PER_POINT = 3;
/** Between which shares of a fall what somebody holds leaves their hands and comes to lie on the ground. */
const LEAVES = { from: 0.3, to: 0.75 } as const;
/** So much is left free round whatever lies there, in metres. */
const FREE = 0.05;
/** A thing is laid this much further from where it fell at a time, and no further than this, in metres, on this many sides of there. */
const FURTHER = { step: 0.05, most: 1.5, ways: 12 } as const;
/** The room of the feet of whoever struck somebody down. */
const FEET = roundRoom(0.3, 0.2);

/** A fighter with what it does: the battle says what, and once it goes down, how it falls is picked for it, and what it held lies beside it, clear of what stands on the board. */
export interface Doing {
  readonly fighter: FighterShown;
  readonly fall: Fall | undefined;
  readonly board: FightingGround;
}

/** How a fighter is seen: its figure and body, the rows of the move it shows, and how far into that it is, as a share. */
export interface Seen {
  readonly figure: FighterFigure;
  readonly body: Body;
  readonly rows: ClipRows;
  readonly share: number;
}

/** What lies there of one who fell: where each thing is, and the room that they and all of it take on their storey, as if that were on the ground. */
interface Left {
  readonly fall: Fall;
  readonly level: Level;
  readonly things: ReadonlyMap<HeldPart, Matrix>;
  readonly taken: readonly Room[];
}

/** What those who have fallen held: it leaves their hands as they go down, and lies flat on the ground beside them, clear of everybody who lies there. */
export class FallenThings {
  private readonly models: CrowdModels;
  private readonly left = new Map<string, Left>();

  constructor(models: CrowdModels) {
    this.models = models;
  }

  /** Forgets whoever doesn't lie there any more as they fell. */
  follow(fallOf: (id: string) => Fall | undefined): void {
    for (const [id, { fall }] of this.left) if (fallOf(id) !== fall) this.left.delete(id);
  }

  /** What a fighter holds, or held until it fell, as it is drawn: from its hands down to the ground beside it. */
  asTheyFall({ fighter, fall, board }: Doing, seen: Seen, inHand: readonly InHand[]): readonly InHand[] {
    if (!fall || this.models.lacks(seen.figure)) return inHand;
    const { things } = this.left.get(fighter.id) ?? this.lay(fighter, fall, seen, board);
    const gone = eased(shareOf(seen.share, LEAVES.from, LEAVES.to));
    return inHand.map((thing) => {
      const lies = things.get(thing.part);
      return lies && gone > 0 ? { ...thing, placed: Matrix.DecomposeLerp(thing.placed, lies, gone) } : thing;
    });
  }

  /** Finds out where what a fighter held lies in the end, once for each fall. */
  private lay({ id, at, facing }: FighterShown, fall: Fall, { figure, body, rows }: Seen, board: FightingGround): Left {
    const ground = new LyingGround(board, at, fall);
    const place = placementOf(Math.atan2(facing.x, facing.z) + fall.turn, { x: at.x + fall.thrown.x, z: at.z + fall.thrown.z });
    const struckFrom = roomAt(FEET, { x: at.x + facing.x, z: at.z + facing.z, heading: 0 });
    const others = [struckFrom, ...[...this.left.values()].flatMap(({ level, taken }) => (level === ground.level ? taken : []))];
    const things = new Map<HeldPart, Matrix>();
    let taken: readonly Room[] = [roomOfBody(body, figure, rows.end, place)];
    for (const { part, model, placed } of this.models.held.allInHand(figure, body, rows.end, place)) {
      const hand = socketAt(body.sockets.get(part.bone) as Float32Array, rows.end, place).getTranslation();
      const lies = laidFlat(model.corners, placed, hand);
      const room = roomOfHeld(model, lies);
      const aside = clearOf(room, [...taken, ...others], ground);
      things.set(part, lies.multiply(Matrix.Translation(aside.x, 0, aside.z)).multiply(ground.onto));
      taken = [...taken, roomAt(room, { ...aside, heading: 0 })];
    }
    const left: Left = { fall, level: ground.level, things, taken };
    this.left.set(id, left);
    return left;
  }
}

/** The room somebody's body takes who is placed so and shows this row of its moves. */
function roomOfBody(body: Body, { show }: FighterFigure, row: number, place: Matrix): Room {
  const flesh = bodyPointsOf(body, show).as(body.rows.read(row));
  return roomOf(Array.from({ length: flesh.length / FLOATS_PER_POINT }, (_, index) => spotIn(Vector3.FromArray(flesh, index * FLOATS_PER_POINT), place).asArray()).flat());
}

/** How far a thing has to be moved over the ground, and which way, to lie clear of all this: as little as can be, or to where it is in it the least. */
function clearOf(room: Room, taken: readonly Room[], ground: LyingGround): Point {
  const near = taken.flat();
  const freeAt = (aside: Point): number => {
    const there = roomAt(room, { ...aside, heading: 0 });
    return Math.min(between(there, near), ...there.map(({ from, to, reach }) => ground.freeBeside(from, to) - reach));
  };
  const tried = Array.from({ length: Math.round(FURTHER.most / FURTHER.step) * FURTHER.ways + 1 }, (_, index) => {
    const far = Math.ceil(index / FURTHER.ways) * FURTHER.step;
    const way = (index * 2 * Math.PI) / FURTHER.ways;
    return { x: Math.sin(way) * far, z: Math.cos(way) * far };
  });
  let best = { aside: tried[0] as Point, free: -Infinity };
  for (const aside of tried) {
    const free = freeAt(aside);
    if (free >= FREE) return aside;
    if (free > best.free) best = { aside, free };
  }
  return best.aside;
}
