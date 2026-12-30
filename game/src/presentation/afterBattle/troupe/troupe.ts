import type { Fate } from "../../../application/view/viewModel";
import type { Stance } from "../../camp/onFoot/performer";
import { STANDS } from "../../camp/onFoot/rooms";
import { stays } from "../../camp/onFoot/walking";
import { Bringing } from "./bringing";
import type { Thrown } from "./bringing";
import { Comrades } from "./comrades";
import { deal, roomOfClient, settledWith } from "./dealing";
import type { Answer, Deal } from "./dealing";
import { declare, roomOfCustoms } from "./declaring";
import type { Customs, Declaration } from "./declaring";
import { Fallen } from "./fallen";
import { Field } from "./field";
import type { OnField } from "./field";
import type { Load } from "./loads";
import type { Member, Thing } from "./member";
import { exult } from "./risers";

/** What stands before the band: the chest its gold goes into, the pile of what it carried out, and the desk of Hell's customs; null for what isn't there. */
export interface Before {
  readonly chest: Thing | null;
  readonly pile: Thing | null;
  readonly desk: Thing | null;
}

/**
 * Everybody on the field once a battle is over: where each of them is and what they do, moment by moment. It draws
 * nothing. Each thing asked of them is acted out from then on, and the answer says how long that takes, in seconds. What
 * they may do is played by pieces of its own; here is only what it all adds up to.
 */
export class Troupe {
  private readonly field: Field;
  private readonly fallen: Fallen;
  private readonly comrades: Comrades;
  private readonly bringing: Bringing;
  private readonly client: string | null;
  private readonly customs: Customs | null;

  /** `loads`: what each of them has to throw onto the pile. */
  constructor(members: readonly Member[], { chest, pile, desk }: Before, loads: ReadonlyMap<string, Load>, by: OnField) {
    this.field = new Field(members, [chest, pile, desk].filter((thing) => thing !== null), by);
    this.fallen = new Fallen(this.field);
    this.comrades = new Comrades(this.field, this.fallen);
    this.bringing = new Bringing(this.field, pile, loads);
    const [client = null, officer = null] = (["client", "customs"] as const).map((as) => members.find(({ awaits }) => awaits === as)?.id);
    this.client = client;
    this.customs = officer === null ? null : { officer, desk };
  }

  /** Finds out beforehand how much room everybody takes in all they may do, so that nothing stands still for it once they go. */
  measure(): void {
    for (const id of this.field.members.keys()) for (const poses of [STANDS, this.field.walking(id)]) this.field.rooms(id, poses);
    for (const id of this.bringing.who) this.bringing.roomAtPile(id);
    if (this.client) roomOfClient(this.field, this.client);
    if (this.customs) roomOfCustoms(this.field, this.customs);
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

  /** Hell's customs ask, which takes so many seconds, hear that there is nothing to declare, and stamp it; null where nobody asks. */
  declare(asking: number, now: number): Declaration | null {
    return this.customs === null ? null : declare(this.field, this.customs, asking, now);
  }

  /** Whoever had the mission done gets what they asked for, or word of it, and pays or doesn't; null where nobody did. */
  deal(answer: Answer, now: number): Deal | null {
    return this.client === null ? null : deal(this.field, this.client, answer, now);
  }

  /** Everybody who has something to throw onto the pile does, and all go to their places who are anywhere else; says when each thing is let go of. */
  bring(now: number): readonly Thrown[] {
    this.comrades.leave();
    return this.bringing.bring(now);
  }

  /** These raise what they hold to the sky, one after another; says when each does. */
  exult(ids: readonly string[], now: number, within: number): ReadonlyMap<string, number> {
    return exult(this.field, ids, now, within);
  }

  /** Everybody is at once where they will be once all is told. `clientHas`: whether the client has what they asked for. */
  settle(fates: ReadonlyMap<string, Fate>, now: number, clientHas = false): void {
    this.comrades.leave();
    for (const [id, fate] of fates) this.field.meets(id, fate);
    for (const [id, { awaits }] of this.field.members) {
      this.field.unburden(id);
      const settled = awaits === "customs" ? this.field.atHome(id) : awaits === "client" ? settledWith(this.field.spotOf(id), clientHas) : this.fallen.after(id, fates.get(id) ?? null);
      this.field.performerOf(id).instead(now, stays(settled, 0));
    }
  }
}
