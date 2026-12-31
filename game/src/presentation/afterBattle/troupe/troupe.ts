import type { Fate } from "../../../application/view/viewModel";
import type { Stance } from "../../camp/onFoot/performer";
import { STANDS, WALKS } from "../../camp/onFoot/rooms";
import { stays } from "../../camp/onFoot/walking";
import { Comrades } from "./comrades";
import { Fallen } from "./fallen";
import { Field } from "./field";
import type { OnField } from "./field";
import { goBack } from "./goingBack";
import type { Member } from "./member";
import { exult } from "./risers";

/**
 * Everybody on the field once a battle is over: where each of them is and what they do, moment by moment. It draws
 * nothing. Each thing asked of them is acted out from then on, and the answer says how long that takes, in seconds. What
 * they may do is played by pieces of its own; here is only what it all adds up to.
 */
export class Troupe {
  private readonly field: Field;
  private readonly fallen: Fallen;
  private readonly comrades: Comrades;

  constructor(members: readonly Member[], by: OnField) {
    this.field = new Field(members, by);
    this.fallen = new Fallen(this.field);
    this.comrades = new Comrades(this.field, this.fallen);
  }

  /** Finds out beforehand how much room everybody takes in all they may do, so that nothing stands still for it once they go. */
  measure(): void {
    for (const id of this.field.members.keys()) for (const poses of [STANDS, WALKS]) this.field.rooms(id, poses);
  }

  /** How far to a side of the road's middle what fell from anybody's hands reaches, in metres. */
  get halfWide(): number {
    return this.fallen.halfWide;
  }

  at(now: number): ReadonlyMap<string, Stance> {
    return this.field.at(now);
  }

  /** The nearest one on their feet goes to a fallen fighter, who clings to life, and kneels; says when they are there. */
  attend(fallenId: string, now: number): number {
    return this.comrades.attend(fallenId, now);
  }

  /** A fallen fighter meets their fate; says for how long that is seen before it may be put into words, and how long all of it lasts, in seconds. */
  tell(fallenId: string, fate: Fate, now: number): { readonly wordless: number; readonly lasts: number } {
    return this.comrades.tell(fallenId, fate, now);
  }

  /** Nobody stays beside the fallen any longer: all go back to their places. */
  goBack(now: number): void {
    this.comrades.leave();
    goBack(this.field, now);
  }

  /** These raise what they hold to the sky, one after another; says when each does. */
  exult(ids: readonly string[], now: number, within: number): ReadonlyMap<string, number> {
    return exult(this.field, ids, now, within);
  }

  /** Everybody is at once where they will be once all is told. */
  settle(fates: ReadonlyMap<string, Fate>, now: number): void {
    this.comrades.leave();
    for (const [id, fate] of fates) this.field.meets(id, fate);
    for (const id of this.field.members.keys()) this.field.performerOf(id).instead(now, stays(this.fallen.after(id, fates.get(id) ?? null), 0));
  }
}
