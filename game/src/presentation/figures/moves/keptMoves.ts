import type { MovesAsked, MoveSource, RecordedMove, RecordedMoves } from "./recordedMove";
import { AS_MODELLED, numbersOf } from "./recordedMove";

/** Moves to be recorded. Whether a picture waits for them may change until they are begun with. */
export interface MoveOrder {
  readonly asked: MovesAsked;
  readonly isAwaited: boolean;
}

/** Whoever records moves, those awaited before any others. */
export interface MoveRecorders {
  record(order: MoveOrder): Promise<RecordedMoves>;
}

/** So many bytes of moves are kept: those of a large band in camp, in battle and after it, several times over. */
const ROOM = 256 * 1024 * 1024;

/** A clip of a body: on its way, or here; null for one the body hasn't got. */
interface Kept {
  readonly comes: Promise<RecordedMove | null>;
  readonly order: { isAwaited: boolean };
  /** How many bytes it takes; 0 until it is here. */
  takes: number;
}

/**
 * Has each move of each body recorded once, and keeps it for whatever picture shows that body next: working a move out takes
 * far longer than showing it. What there is no more room for goes, those first that were asked for the longest ago.
 */
export class KeptMoves implements MoveSource {
  private readonly recorders: MoveRecorders;
  private readonly room: number;
  /** The one asked for last at the end. */
  private readonly kept = new Map<string, Kept>();

  /** `room`: how many bytes it may keep. */
  constructor(recorders: MoveRecorders, room = ROOM) {
    this.recorders = recorders;
    this.room = room;
  }

  /** Moves that a picture waits for. */
  recorded(asked: MovesAsked): Promise<RecordedMoves> {
    return this.ask(asked, true);
  }

  ahead(asked: MovesAsked): void {
    // Whoever needs them asks again, and hears then what is wrong.
    void this.ask(asked, false).catch(() => {});
  }

  private async ask(asked: MovesAsked, isAwaited: boolean): Promise<RecordedMoves> {
    const clips = [...asked.clips];
    const missing = clips.filter(([clip]) => !this.find(asked, clip));
    if (missing.length > 0) this.order({ ...asked, clips: new Map(missing) }, isAwaited);
    const moves = await Promise.all(clips.map(async ([clip]) => {
      const kept = this.find(asked, clip) as Kept;
      if (isAwaited) kept.order.isAwaited = true;
      return [clip, await kept.comes] as const;
    }));
    const found = moves.flatMap(([clip, move]) => (move ? [[clip, move] as const] : []));
    if (found.length > 0 || asked.clips.has(AS_MODELLED)) return new Map(found);
    return this.ask({ ...asked, clips: new Map([[AS_MODELLED, 1]]) }, isAwaited);
  }

  /** A clip as it is kept: the body's own once that is here, whatever it is lent, or else what was recorded with the same model lending it moves. */
  private find(asked: MovesAsked, clip: string): Kept | null {
    const own = nameOf({ ...asked, lent: null }, clip);
    const name = (this.kept.get(own)?.takes ?? 0) > 0 ? own : nameOf(asked, clip);
    const kept = this.kept.get(name);
    if (!kept) return null;
    this.kept.delete(name);
    this.kept.set(name, kept);
    return kept;
  }

  private order(asked: MovesAsked, isAwaited: boolean): void {
    const order = { asked, isAwaited };
    const recorded = this.recorders.record(order);
    for (const clip of asked.clips.keys()) {
      const name = nameOf(asked, clip);
      const kept: Kept = { comes: recorded.then((moves) => moves.get(clip) ?? null), order, takes: 0 };
      this.kept.set(name, kept);
      kept.comes.then((move) => this.arrived(asked, clip, kept, move), () => void this.kept.delete(name));
    }
  }

  private arrived(asked: MovesAsked, clip: string, kept: Kept, move: RecordedMove | null): void {
    if (!move) return;
    kept.takes = numbersOf(move).reduce((sum, { byteLength }) => sum + byteLength, 0);
    // Its own move is the same whatever it is lent.
    if (!move.isLent && this.kept.delete(nameOf(asked, clip))) this.kept.set(nameOf({ ...asked, lent: null }, clip), kept);
    this.makeRoom();
  }

  private makeRoom(): void {
    let taken = [...this.kept.values()].reduce((sum, { takes }) => sum + takes, 0);
    for (const [name, { takes }] of this.kept) {
      if (taken <= this.room) return;
      if (takes === 0) continue;
      this.kept.delete(name);
      taken -= takes;
    }
  }
}

/** What a clip of a body is kept by. */
const nameOf = ({ model, lent, clips, leftOut, still }: MovesAsked, clip: string): string => JSON.stringify([model, lent, [...leftOut].toSorted(), still, clip, clips.get(clip)]);
