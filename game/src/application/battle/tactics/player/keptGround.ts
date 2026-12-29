import type { BattleFighterId } from "../../../../domain/battle/battleState";

/** Somebody's ground, such as that they watch: what it goes by now, and how to work it out. */
export interface OnesGround<Ground> {
  readonly id: BattleFighterId;
  /** It stays what it was for as long as this does. */
  readonly from: string;
  readonly ground: () => Ground;
}

/** Ground that several have together, worked out anew only for whoever it is another for by now: it is asked for in every frame. */
export class KeptGround<Ground extends object> {
  private readonly together: (grounds: readonly Ground[]) => Ground;
  private readonly byOne = new Map<BattleFighterId, { readonly from: string; readonly ground: Ground }>();
  private last: { readonly grounds: readonly Ground[]; readonly together: Ground };

  /** `none` is the ground of nobody, and `together` puts that of several together. */
  constructor(none: Ground, together: (grounds: readonly Ground[]) => Ground) {
    this.together = together;
    this.last = { grounds: [], together: none };
  }

  /** The ground of all of these: the very same one until it changes. */
  of(ones: readonly OnesGround<Ground>[]): Ground {
    const grounds = ones.map((one) => this.groundOf(one));
    if (grounds.length !== this.last.grounds.length || grounds.some((ground, index) => ground !== this.last.grounds[index])) this.last = { grounds, together: this.together(grounds) };
    return this.last.together;
  }

  private groundOf({ id, from, ground }: OnesGround<Ground>): Ground {
    const known = this.byOne.get(id);
    if (known?.from === from) return known.ground;
    const now = ground();
    this.byOne.set(id, { from, ground: now });
    return now;
  }
}
