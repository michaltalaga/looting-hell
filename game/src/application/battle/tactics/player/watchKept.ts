import type { BattleFighter, BattleState } from "../../../../domain/battle/battleState";
import type { WatchedGround } from "../../../../domain/battle/noticing";
import { groundWatchedBy, watchedTogether } from "../../../../domain/battle/noticing";
import { heightOf } from "../../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { UNWATCHED } from "../../../view/battle/boardHighlights";
import { KeptGround } from "./keptGround";

/** How far somebody who keeps watch has to walk, in metres, or to turn, in radians, for the ground they watch to be shown anew: as they go their round it needn't be at every frame. */
const HAS_MOVED = 0.15;
const HAS_TURNED = Math.PI / 36;

/** The ground that somebody keeps watch over, worked out anew only for whoever has moved, or as a door has. */
export class WatchKept {
  private readonly kept = new KeptGround<WatchedGround>(UNWATCHED, watchedTogether);

  /** The ground these keep watch over together: the very same one until it changes. `share`: against whoever is noticed only up to this share of the usual distance. */
  by(watchers: readonly BattleFighter[], { openDoors }: Pick<BattleState, "openDoors">, knowledge: Pick<TacticalKnowledge, "space" | "tactics">, share = 1): WatchedGround {
    return this.kept.of(watchers.map((watcher) => ({ id: watcher.id, from: JSON.stringify([openDoors, share, stanceOf(watcher)]), ground: () => groundWatchedBy(watcher, knowledge, share) })));
  }
}

/** Where somebody stands and which way they look, as roughly as it matters here. */
function stanceOf({ at, facing }: BattleFighter): readonly number[] {
  return [...[at.x, at.z, heightOf(at)].map((metres) => Math.round(metres / HAS_MOVED)), Math.round(Math.atan2(facing.x, facing.z) / HAS_TURNED)];
}
