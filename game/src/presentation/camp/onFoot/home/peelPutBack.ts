import { eased, shareOf } from "../../../../domain/shares";
import { besideOf } from "../../road/ground";
import type { Standing } from "../../road/ground";
import { BEARINGS, UNLADEN_ALOFT } from "../bearing";
import type { Goings } from "../goings";
import type { Stance } from "../performer";
import { PEEL } from "./peel";

const { sets } = BEARINGS.peel;

/** Whoever has lifted a relic in goes to where the shovel is to stand, and plants it there. */
interface PuttingBack {
  readonly id: string;
  readonly peel: Standing;
  /** For how long they have been planting it, in seconds; null: they are on their way. */
  readonly since: number | null;
}

/** The long shovel once the relic is off it: whoever bore it takes it to where it stands from then on, and plants it in the earth there. */
export class PeelPutBack {
  /** The moves that takes. */
  static readonly moves: readonly string[] = [UNLADEN_ALOFT.stands.clip, UNLADEN_ALOFT.walk, sets.clip];
  private readonly goings: Goings;
  private under: PuttingBack | null = null;

  constructor(goings: Goings) {
    this.goings = goings;
  }

  /** Whether somebody still has it, or has only just let go of it. */
  get isGoingOn(): boolean {
    return this.under !== null;
  }

  /** Has somebody take it to where it is to stand. */
  begin(id: string, peel: Standing): void {
    const { aside, ahead } = PEEL.planted;
    this.under = { id, peel, since: null };
    this.goings.send(id, { ...besideOf(peel, { x: aside, out: -ahead, turn: 0 }), doing: "stand", goes: UNLADEN_ALOFT });
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    const { goings, under } = this;
    if (!under) return;
    const { id, peel, since } = under;
    if (goings.ownPlaceOf(id) === null) this.under = null;
    else if (since !== null) {
      this.under = { ...under, since: since + seconds };
      if (since + seconds >= sets.takes) this.leave(id);
    } else if (goings.isInPlace(id)) {
      const at = goings.stanceOf(id);
      this.under = { ...under, since: 0 };
      if (at) goings.lend(id, () => plantingAt(at, peel, this.under?.since ?? sets.takes));
    }
  }

  /** Has it stand there at once, and whoever bore it be where they belong. */
  end(): void {
    if (this.under) this.goings.putInPlace(this.under.id);
    this.under = null;
  }

  private leave(id: string): void {
    this.goings.giveBack(id, true);
    this.goings.send(id, null);
    this.under = null;
  }
}

/** How somebody is so many seconds into planting it there. */
function plantingAt({ x, z, turn }: Standing, peel: Standing, seconds: number): Stance {
  return { x, z, turn, pose: { ...UNLADEN_ALOFT.stands, clip: sets.clip, at: Math.min(1, seconds / sets.takes) }, setUp: { ...peel, deep: PEEL.planted.deep, share: eased(shareOf(seconds, ...sets.rests)) } };
}
