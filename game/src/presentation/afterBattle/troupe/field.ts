import type { Fate } from "../../../application/view/viewModel";
import type { Room } from "../../battle/room/room";
import { clearSteps } from "../../camp/onFoot/clearSteps";
import type { Laid } from "../../camp/onFoot/layingDown";
import type { Stance } from "../../camp/onFoot/performer";
import { Performer } from "../../camp/onFoot/performer";
import type { Gait, Rooms } from "../../camp/onFoot/rooms";
import { LADEN, roomThere, STROLL, walksWith } from "../../camp/onFoot/rooms";
import { isSamePlace } from "../../camp/onFoot/samePlace";
import type { Walker } from "../../camp/onFoot/walking";
import { standing, walks } from "../../camp/onFoot/walking";
import { apart } from "../../camp/onFoot/wayRound";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import type { Pose } from "../../camp/road/poses";
import type { Footing } from "../../figures/footwork";
import { isUpAfter } from "./acts";
import type { Member, Thing } from "./member";

/** How many rounds of steps somebody takes a second: to a fallen comrade, to the pile or back from it, and where many wait for their turn there. */
export const PACE = { worried: 1.25, usual: 1.05, queueing: 1.3 } as const;

/** What says how people walk there, how much room they take, and how much what they lay on the ground does. */
export interface OnField {
  readonly walker: Walker;
  readonly rooms: Rooms;
  readonly laid: Laid;
}

/** Who is on the field after a battle, where each of them is and what they do, moment by moment, and the room all of it takes: what every scene that is played there goes by. */
export class Field {
  readonly members: ReadonlyMap<string, Member>;
  readonly rooms: Rooms;
  readonly laid: Laid;
  private readonly walker: Walker;
  private readonly things: readonly Thing[];
  private readonly performers: Map<string, Performer>;
  private readonly fates = new Map<string, Fate>();
  /** Those whose arms are still full. */
  private readonly laden: Set<string>;

  constructor(members: readonly Member[], things: readonly Thing[], { walker, rooms, laid }: OnField) {
    this.members = new Map(members.map((member) => [member.id, member]));
    this.things = things;
    this.walker = walker;
    this.rooms = rooms;
    this.laid = laid;
    this.laden = new Set(members.filter(({ isLaden }) => isLaden).map(({ id }) => id));
    this.performers = new Map(members.map(({ id }) => [id, new Performer(this.atHome(id))]));
    for (const { id, fate } of members) if (fate) this.meets(id, fate);
  }

  at(now: number): ReadonlyMap<string, Stance> {
    return new Map([...this.performers].map(([id, performer]) => [id, performer.at(now)]));
  }

  /** Has somebody be there so from the beginning. */
  begins(id: string, stance: Stance): void {
    this.performers.set(id, new Performer(stance));
  }

  performerOf(id: string): Performer {
    const performer = this.performers.get(id);
    if (!performer) throw new Error(`${id} is not on the field`);
    return performer;
  }

  /** When all are done with what they are at. */
  get freeAt(): number {
    return Math.max(0, ...[...this.performers.values()].map(({ freeAt }) => freeAt));
  }

  isFateKnown(id: string): boolean {
    return this.fates.has(id);
  }

  meets(id: string, fate: Fate): void {
    this.fates.set(id, fate);
  }

  /** Those of the band who can walk now. */
  get able(): readonly string[] {
    return [...this.members.values()].filter(({ id, fell, awaits }) => {
      const fate = this.fates.get(id);
      return awaits === undefined && (!fell || (fate !== undefined && isUpAfter(fate)));
    }).map(({ id }) => id);
  }

  isLaden(id: string): boolean {
    return this.laden.has(id);
  }

  /** Somebody has their arms free from now on. */
  unburden(id: string): void {
    this.laden.delete(id);
  }

  /** How somebody goes about now, by whether their arms are full. */
  gaitOf(id: string): Gait {
    return this.isLaden(id) ? LADEN : STROLL;
  }

  /** The poses somebody shows on their way now. */
  walking(id: string): readonly Pose[] {
    return walksWith(this.gaitOf(id));
  }

  spotOf(id: string): Standing {
    return (this.members.get(id) as Member).spot;
  }

  /** Where somebody stands once all is done: one who fell and got up looks at the viewer. */
  homeOf(id: string): Standing {
    const { spot, fell } = this.members.get(id) as Member;
    return fell ? { ...spot, turn: 0 } : spot;
  }

  /** Somebody in their place with nothing to do. */
  atHome(id: string): Stance {
    return standing(this.homeOf(id), this.members.get(id)?.pose ?? this.gaitOf(id).stands);
  }

  /** The room somebody takes in their place. */
  roomAtHome(id: string): Room {
    return roomThere(this.rooms(id, [this.gaitOf(id).stands]), this.spotOf(id));
  }

  /** The room somebody takes now, with what they have laid on the ground. */
  roomNow(id: string, now: number): Room {
    const at = this.performerOf(id).at(now);
    return at.putDown ? [...roomThere(this.rooms(id, [bare(at.pose)]), at), ...roomThere(this.laid(id), at.putDown)] : roomThere(this.rooms(id, [at.pose]), at);
  }

  /** The room the things there take. */
  get roomOfThings(): readonly Room[] {
    return this.things.map(({ room }) => room());
  }

  /** The room that is taken by all but these: by the others and by the things there. */
  takenBut(but: readonly string[], now: number): readonly Room[] {
    return [...this.roomOfThings, ...[...this.members.keys()].filter((id) => !but.includes(id)).flatMap((id) => this.takenBy(id, now))];
  }

  /** The room somebody takes now, and the one they are going back to. */
  takenBy(id: string, now: number): readonly Room[] {
    const there = this.roomNow(id, now);
    return !this.able.includes(id) || isSamePlace(this.performerOf(id).at(now), this.spotOf(id)) ? [there] : [there, this.roomAtHome(id)];
  }

  /** How far off somebody is now. */
  far(id: string, place: GroundPoint, now: number): number {
    return apart(this.performerOf(id).at(now), place);
  }

  /** Steps that take somebody there clear of everything, and of these `others` too, so many rounds of them a second. */
  steps(id: string, from: Standing, to: Standing, rounds: number, now: number, others: readonly Room[] = []): readonly Footing[] {
    const gait = this.gaitOf(id);
    return clearSteps(this.walker, { id, room: this.rooms(id, walksWith(gait)), gait: { ...gait, rounds } }, from, to, [...this.takenBut([id], now), ...others]);
  }

  /** Has somebody go back to their place once they are done where they are. */
  goHome(id: string, now: number): void {
    const performer = this.performerOf(id);
    const from = Math.max(now, performer.freeAt);
    performer.thereafter(from, walks(this.steps(id, performer.at(from), this.homeOf(id), PACE.usual, from), this.gaitOf(id)));
  }
}

/** How somebody holds themselves, but for what they hold. */
export const bare = (pose: Pose): Pose => ({ ...pose, holds: false });
