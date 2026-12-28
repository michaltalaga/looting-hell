import type { BattleFighter, BattleFighterId, BattleState, SideId } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { WatchedGround } from "../../../../domain/battle/noticing";
import { watchedGround } from "../../../../domain/battle/noticing";
import { knownFinds } from "../../../../domain/battle/plunder";
import type { Point } from "../../../../domain/battle/point";
import { seenBy, seenIn } from "../../../../domain/battle/sight";
import { LastSeen } from "../lastSeen";
import { UNWATCHED } from "../tacticalHighlights";
import type { TacticalSession } from "../tacticalSession";

/** What the player sees of the battle: only the enemies whom their own fighters see. */
export class Sight {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly lastSeen = new LastSeen();
  /** The ground watched when it was last asked for, by whom, from where. */
  private lastWatched: { readonly by: string; readonly ground: WatchedGround } = { by: "", ground: UNWATCHED };

  constructor(session: TacticalSession, sideId: SideId) {
    this.session = session;
    this.sideId = sideId;
  }

  /** The enemies in the player's sight. Whom only a fighter just struck down saw stays in it until something else happens, so nobody vanishes as they strike; after the last fall of a battle nothing does. */
  get enemies(): ReadonlySet<BattleFighterId> {
    const { state, context, justFallen } = this.session;
    return seenBy(state.battle, this.sideId, context.space, context.tactics, justFallen);
  }

  /** The battle as the player may see it: enemies out of sight left out, and what nobody has found yet. */
  get battle(): BattleState {
    const { battle } = this.session.state;
    const { enemies } = this;
    const { plunder } = battle;
    const fighters = battle.fighters.filter((fighter) => fighter.sideId === this.sideId || !isStanding(fighter) || enemies.has(fighter.id));
    return { ...battle, fighters, ...(plunder ? { plunder: { ...plunder, finds: knownFinds(plunder.finds) } } : {}) };
  }

  /** All in sight who are on their feet, the player's own too. */
  get standing(): readonly BattleFighter[] {
    return this.battle.fighters.filter(isStanding);
  }

  /** Where the enemies were as the player lost sight of them, as long as the battle goes on: they may be anywhere by now. */
  get lostAt(): readonly Point[] {
    return this.session.state.phase === "over" ? [] : this.lastSeen.places;
  }

  /** The ground watched by those in sight who know nothing of the player's fighters yet. */
  get watched(): WatchedGround {
    const { battle, unaware, phase } = this.session.state;
    if (phase === "over" || unaware.length === 0) return UNWATCHED;
    const { enemies } = this;
    const watchers = battle.fighters.filter(({ id }) => enemies.has(id) && unaware.includes(id));
    // Worked out anew only as one of them comes or goes, or walks, or turns, or a door does.
    const by = JSON.stringify([battle.openDoors, watchers.map(({ id, at, facing }) => [id, at, facing])]);
    if (by !== this.lastWatched.by) this.lastWatched = { by, ground: watchedGround(watchers, this.session.context) };
    return this.lastWatched.ground;
  }

  /** Whether fighters are moving in a fight but none of them where the player can see: their walk needn't be watched. */
  get isOnlyUnseenMoving(): boolean {
    const { state: { battle, phase }, busy, context, justFallen } = this.session;
    if (phase !== "fighting" || !busy) return false;
    const isSeen = seenIn(battle, this.sideId, context.space, context.tactics, justFallen);
    const moving = battle.fighters.filter((fighter) => isStanding(fighter) && (fighter.route.length > 0 || fighter.blow !== null));
    return moving.every((fighter) => fighter.sideId !== this.sideId && !isSeen(fighter));
  }

  /** Takes note of where everybody in sight is now, to know where they were once they are out of it. */
  look(): void {
    this.lastSeen.look(this.session.state.battle, this.sideId, this.enemies, this.session.context);
  }

  /** Knows of nobody seen before any more. */
  forget(): void {
    this.lastSeen.forget();
  }
}
