import type { BattleFighter, BattleFighterId, BattleState, SideId } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import { letsBy } from "../../../../domain/battle/permit";
import type { WatchedGround } from "../../../../domain/battle/noticing";
import { knownFinds } from "../../../../domain/battle/plunder";
import type { Point } from "../../../../domain/battle/point";
import { seenBy, seenIn } from "../../../../domain/battle/sight";
import { UNWATCHED } from "../../../view/battle/boardHighlights";
import { LastSeen } from "../lastSeen";
import type { TacticalSession } from "../tacticalSession";
import { WatchKept } from "./watchKept";

/** What the player sees of the battle: only the enemies whom their own fighters see. */
export class Sight {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly lastSeen = new LastSeen();
  private readonly watchKept = new WatchKept();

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

  /** The ground that those of the enemy keep watch over whom this asks for, of all in sight who know nothing of the player's fighters yet: against whoever is noticed only up to this `share` of the usual distance. */
  watchedBy(isMeant: (watcher: BattleFighter) => boolean, share: number): WatchedGround {
    const { state } = this.session;
    const { battle, unaware, phase } = state;
    if (phase === "over" || unaware.length === 0) return UNWATCHED;
    const { enemies } = this;
    return this.watchKept.by(battle.fighters.filter((fighter) => enemies.has(fighter.id) && unaware.includes(fighter.id) && !letsBy(state, fighter.id) && isMeant(fighter)), battle, this.session.context, share);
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
