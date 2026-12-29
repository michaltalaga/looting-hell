import type { BattleFighter, BattleFighterId, BattleState } from "../../../../domain/battle/battleState";
import type { WatchedGround } from "../../../../domain/battle/noticing";
import { groundWatchedBy, watchedTogether } from "../../../../domain/battle/noticing";
import { heightOf } from "../../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { UNWATCHED } from "../../../view/battle/boardHighlights";

/** How far somebody who keeps watch has to walk, in metres, or to turn, in radians, for the ground they watch to be shown anew: as they go their round it needn't be at every frame. */
const HAS_MOVED = 0.15;
const HAS_TURNED = Math.PI / 36;

/** The ground one watches, and what it was worked out from. */
interface OnesGround {
  readonly from: string;
  readonly ground: WatchedGround;
}

/** The ground that somebody keeps watch over, worked out anew only for whoever has moved, or as a door has. */
export class WatchKept {
  private readonly byOne = new Map<BattleFighterId, OnesGround>();
  private last: { readonly grounds: readonly WatchedGround[]; readonly together: WatchedGround } = { grounds: [], together: UNWATCHED };

  /** The ground these keep watch over together: the very same one until it changes. */
  by(watchers: readonly BattleFighter[], { openDoors }: Pick<BattleState, "openDoors">, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): WatchedGround {
    if (watchers.length === 0) return UNWATCHED;
    const grounds = watchers.map((watcher) => this.groundOf(watcher, JSON.stringify([openDoors, stanceOf(watcher)]), knowledge));
    if (grounds.length !== this.last.grounds.length || grounds.some((ground, index) => ground !== this.last.grounds[index])) this.last = { grounds, together: watchedTogether(grounds) };
    return this.last.together;
  }

  private groundOf(watcher: BattleFighter, from: string, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): WatchedGround {
    const known = this.byOne.get(watcher.id);
    if (known?.from === from) return known.ground;
    const ground = groundWatchedBy(watcher, knowledge);
    this.byOne.set(watcher.id, { from, ground });
    return ground;
  }
}

/** Where somebody stands and which way they look, as roughly as it matters here. */
function stanceOf({ at, facing }: BattleFighter): readonly number[] {
  return [...[at.x, at.z, heightOf(at)].map((metres) => Math.round(metres / HAS_MOVED)), Math.round(Math.atan2(facing.x, facing.z) / HAS_TURNED)];
}
