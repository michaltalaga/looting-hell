import { within } from "../../../../domain/shares";
import { EMPTY_HANDED } from "../bearing";
import type { Act, Stance } from "../performer";
import { Performer, playedBackwards } from "../performer";
import type { Bearer, Bearers } from "../stretcher";
import { byBearer } from "../stretcher";
import { plays, standing, stays } from "../walking";
import { BENDING, heldWhile } from "./bending";
import type { Two } from "./deed";
import { movesOf } from "./moves";

/** The move that each of the two bends down to a stretcher with, as they carry it. */
const LOWERING = byBearer((bearer) => movesOf(bearer).lowering);

/** Two at a stretcher who do one thing after another there, and begin the next only once both are done with the last. */
export class Together {
  private readonly performers: Bearers<Performer>;
  /** From when on they set it down or lift it. */
  private grips: readonly { readonly from: number; readonly lifts: boolean }[] = [];

  /** They begin with the stretcher in their hands. */
  constructor({ places }: Two) {
    this.performers = byBearer((bearer) => new Performer(standing(places[bearer], { clip: movesOf(bearer).standing, holds: false, raised: 0 })));
  }

  /** How long all of it takes, in seconds. */
  get lasts(): number {
    return Math.max(this.performers.front.freeAt, this.performers.rear.freeAt);
  }

  /** Each does this next, from how they are then; says from when on. */
  next(act: (bearer: Bearer, from: Stance) => Act): number {
    const from = this.lasts;
    const acts = byBearer((bearer) => act(bearer, this.performers[bearer].at(from)));
    for (const bearer of ["front", "rear"] as const) this.performers[bearer].thereafter(from, acts[bearer]);
    return from;
  }

  /** They set it down, and are bent down to it then; says when it stands. */
  lowers(): number {
    const from = this.next((bearer, at) => plays(at, LOWERING[bearer], BENDING.lowering));
    this.grips = [...this.grips, { from, lifts: false }];
    return this.lasts;
  }

  /** They let go of it and stand up. */
  standUp(): void {
    this.next((bearer, at) => playedBackwards(plays(at, LOWERING[bearer], BENDING.up)));
    this.next((_, at) => stays(standing(at, EMPTY_HANDED.stands), 0));
  }

  /** They bend down to it again and lift it, by the moves they came with unless told otherwise. */
  takeUp(lowering: Bearers<string> = LOWERING): void {
    this.next((bearer, at) => plays(at, lowering[bearer], BENDING.down));
    const from = this.next((bearer, at) => playedBackwards(plays(at, lowering[bearer], BENDING.lifting)));
    this.grips = [...this.grips, { from, lifts: true }];
  }

  /** How both are then. */
  at(seconds: number): Bearers<Stance> {
    return byBearer((bearer) => this.performers[bearer].at(seconds));
  }

  /** How firmly they have hold of the stretcher then. */
  held(seconds: number): number {
    const last = this.grips.findLast(({ from }) => from <= seconds);
    if (!last) return 1;
    return heldWhile(last.lifts ? 1 - within((seconds - last.from) / BENDING.lifting) : within((seconds - last.from) / BENDING.lowering));
  }
}
