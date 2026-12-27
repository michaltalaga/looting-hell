import { eased } from "../../../../domain/shares";
import type { BakedBody } from "../../../battle/babylon/bakedBody";
import { mixInto } from "../../../battle/babylon/bodyRows";
import type { HeldBody } from "../../../battle/babylon/bodyRows";
import { heldAt, paceOf, roundAt, roundLasts, standingRound } from "../../../battle/babylon/standing";
import { Strides, walkRow } from "../../../battle/babylon/stride";
import { fractionOf } from "../../../battle/fraction";
import { LADDER_MOVES } from "../../onFoot/ladders";
import { armSwingOf } from "../../onFoot/ownWalk";
import type { Pose } from "../../road/poses";
import { plainly, POSES } from "../../road/poses";
import { layOver } from "../laidOver";
import type { BandMoves } from "./bandMoves";
import type { Shown } from "./campPose";
import type { CastMember } from "./cast";

/** How long one move takes to flow into the next, in seconds. */
const FLOWS = 0.3;

/** How somebody was held last, unless that was as a clip has it, and the pose they are flowing out of, since when. */
interface Flow {
  move: string;
  since: number;
  from: HeldBody | null;
  last: HeldBody | null;
}

/** Somebody who holds their body in a pose. */
type Holding = Pick<CastMember, "id" | "figure" | "pose" | "flows">;

/**
 * How everybody holds their body from one moment to the next. For somebody whose moves flow, one goes over into the
 * next, and several may be laid over each other: how they are held is then worked out at every moment.
 */
export class BodiesHeld {
  private readonly moves: BandMoves;
  private readonly strides = new Strides();
  private readonly flows = new Map<string, Flow>();
  /** How many of each body are held in a way of their own at this moment. */
  private readonly written = new Map<BakedBody, number>();
  private now = new Map<string, Shown>();
  private before: ReadonlyMap<string, Shown> = new Map();
  private time = 0;

  constructor(moves: BandMoves) {
    this.moves = moves;
  }

  /** Goes on to the moment that comes this many seconds later. */
  goOn(seconds: number): void {
    this.time += seconds;
    this.written.clear();
    this.before = this.now;
    this.now = new Map();
  }

  /** The body somebody is shown with and the row of it they are held in now; null while it is being made ready. */
  of(member: Holding): Shown | null {
    const shown = this.shown(member);
    if (shown) this.now.set(member.id, shown);
    return shown;
  }

  private shown(member: Holding): Shown | null {
    const { figure, pose, flows } = member;
    const body = this.moves.get(figure, pose.clip);
    if (!body || body.clips.size === 0) return null;
    const flown = flows ? this.flown(member, body) : null;
    if (flown) return flown;
    // Nobody's steps may be left out, or they would slide over the ground.
    const plain = plainly(pose);
    const steps = this.moves.get(figure, plain.clip);
    return steps ? this.asInClip({ ...member, pose: plain }, steps) : this.asInClip(member, body);
  }

  /** Whoever flowed into what they do goes on with it from there. */
  private asInClip(member: Holding, body: BakedBody): Shown {
    const flow = this.flows.get(member.id);
    const goesOn = flow?.move === moveIn(member.pose);
    if (goesOn) flow.last = null;
    else this.flows.delete(member.id);
    return { body, row: Math.round(this.rowOf(member, body, goesOn && flow.from ? flow.since : undefined)) };
  }

  /**
   * Where in its body's animation somebody is, to a fraction of a row. Everybody goes through what they do at a pace of
   * their own, so two who do the same don't move as one: from its start if it is known when they began, or else from a
   * moment of their own. One who walks shows as far as it has got.
   */
  private rowOf({ id, pose: { at, walked } }: Holding, body: BakedBody, began?: number): number {
    const round = standingRound(body.clips);
    const [clip] = round;
    if (walked !== undefined && clip) return walkRow(walked, this.strides.of(body, clip), clip, fractionOf(id));
    if (at !== undefined) return heldAt(round, at);
    return roundAt(round, began === undefined ? fractionOf(id) * roundLasts(round) + this.time * paceOf(id) : (this.time - began) * paceOf(id));
  }

  /** Works out how somebody is held whose moves flow, and writes it down for the graphics card; null where there is nowhere to write it. */
  private flown(member: Holding, body: BakedBody): Shown | null {
    const { id, figure, pose } = member;
    const standing = this.moves.get(figure, POSES.stand.clip);
    if (!standing) return null;
    const spare = this.written.get(standing) ?? 0;
    if (spare >= standing.rows.spare) return null;
    this.written.set(standing, spare + 1);
    const flow = this.flows.get(id) ?? { move: "", since: 0, from: null, last: null };
    this.flows.set(id, flow);
    if (moveIn(pose) !== flow.move) Object.assign(flow, { move: moveIn(pose), since: this.time, from: flow.last ?? this.lastInClip(id) });
    const held = body.rows.read(this.rowOf(member, body, flow.from ? flow.since : undefined));
    layOver(held, body, pose, (clip) => this.moves.moveOf(figure, clip), armSwingOf(id));
    const gone = (this.time - flow.since) / FLOWS;
    if (flow.from && gone < 1) mixInto(held, flow.from, 1 - eased(gone));
    flow.last = held;
    return { body: standing, row: standing.rows.write(spare, held) };
  }

  /** How somebody was held a moment ago as a clip has it. */
  private lastInClip(id: string): HeldBody | null {
    const last = this.before.get(id);
    return last ? last.body.rows.read(last.row) : null;
  }
}

/** What a pose is a move of: held still, a clip is another move than played, and those on a ladder are made to go on from each other, so they are one. */
const moveIn = ({ clip, at }: Pose): string => (LADDER_MOVES.includes(clip) ? "climbing" : `${clip} ${at === undefined ? "played" : "held"}`);
