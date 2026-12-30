import type { Standing } from "../../camp/road/ground";
import type { Piece } from "../../ui/piece";
import type { Haul } from "../afterBattleView";
import type { LineUp } from "../lineUp";
import { AT_DESK } from "../troupe/acts";
import type { Member } from "../troupe/member";
import { CLIENT, CUSTOMS } from "./figuresSeen";

/** Somebody there who isn't of the band: as whom, where, and what is laid over them. */
interface Awaiting extends Pick<Member, "id" | "awaits" | "pose"> {
  readonly tag: Piece;
  readonly spotIn: (line: LineUp) => Standing;
}

/** Whoever waits before the gate for the band to come: whoever had the mission done, and Hell's customs. */
export class WhoAwaits {
  private readonly all: readonly Awaiting[];
  /** The only one of them who is looked at; null while everybody is. */
  private only: string | null = null;

  constructor({ client, customs }: Pick<Haul, "client" | "customs">) {
    this.all = [
      ...(client ? [{ id: CLIENT, awaits: "client", tag: client.tag, spotIn: (line: LineUp) => line.client } as const] : []),
      ...(customs ? [{ id: CUSTOMS, awaits: "customs", tag: customs.tag, spotIn: (line: LineUp) => line.customs, pose: AT_DESK } as const] : []),
    ];
  }

  members(line: LineUp, hasMoves: (id: string) => boolean): readonly Member[] {
    return this.all.map(({ tag: _tag, spotIn, ...one }) => ({ ...one, fell: false, fate: null, spot: spotIn(line), hasMoves: hasMoves(one.id) }));
  }

  /** The viewer goes up to one of them, or sees everybody. */
  lookAt(only: string | null): void {
    this.only = only;
  }

  /** Whether the viewer is up at this one, away from all that goes on elsewhere. */
  isLookedAt(id: string): boolean {
    return this.only === id;
  }

  /** The words over each of them, and whether they are seen: those of whoever is only half in the picture would be cut off by its edge. */
  get words(): readonly { readonly id: string; readonly tag: Piece; readonly isSeen: boolean }[] {
    return this.all.map(({ id, tag }) => ({ id, tag, isSeen: this.only === null || this.only === id }));
  }
}
