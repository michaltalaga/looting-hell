import type { BattleFighterId } from "../../../../domain/battle/battleState";
import type { BattleNews, BlowsAftermath, FightCause, TacticalFact } from "../../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../../domain/battle/tacticalRefusal";
import { describeTacticalRefusal } from "../whyNot";

/** An enemy has come in sight for the first time: who, and whose. */
export type Sighted = Extract<TacticalFact, { type: "sighted" }>;

/** What the player has been told last: what has happened in the battle, and what came of what they asked for. */
export class Told {
  private said: string | null = null;
  private last: BattleNews | null = null;
  private since: readonly BlowsAftermath[] = [];
  private by: BattleFighterId | null = null;
  private seen: Sighted | null = null;
  private met: FightCause | null = null;

  /** Why something they asked for isn't done; null: nothing stands in its way. */
  get notice(): string | null {
    return this.said;
  }

  get news(): BattleNews | null {
    return this.last;
  }

  /** What else came of the blow the news tell of. */
  get cameOfIt(): readonly BlowsAftermath[] {
    return this.since;
  }

  /** Who heard the blow the news tell of, from where they kept watch; null: nobody. */
  get heardBy(): BattleFighterId | null {
    return this.by;
  }

  /** Who has just come in sight, and whose, until the player does something. */
  get justSighted(): Sighted | null {
    return this.seen;
  }

  /** Through whom a fight has just begun, or more of the enemy have joined it, until the player does something. */
  get justMet(): FightCause | null {
    return this.met;
  }

  /** The player does something: what was said of what they did before is over. */
  startAnew(): void {
    this.said = null;
    this.seen = null;
    this.met = null;
  }

  /** Something has happened; null: nothing has yet, as the battle is back at an earlier moment. */
  of(news: BattleNews | null): void {
    this.last = news;
    this.since = [];
    this.by = null;
    if (news?.type === "sighted") this.seen = news;
    if (news?.type === "fightBegan" || news?.type === "joinedFight") this.met = news.cause;
  }

  /** This came of the blow just told of. */
  came(ofIt: BlowsAftermath): void {
    this.since = [...this.since, ofIt];
  }

  /** The blow just told of has been heard. */
  heard(by: BattleFighterId): void {
    this.by = by;
  }

  /** Tells the player this about what they asked for. */
  say(notice: string): void {
    this.said = notice;
  }

  /** Tells the player why something can't be done, if that is so; whether it can. */
  allows(refusal: TacticalRefusal | null): boolean {
    if (refusal) this.say(describeTacticalRefusal(refusal));
    return !refusal;
  }
}
