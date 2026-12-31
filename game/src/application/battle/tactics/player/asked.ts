import type { BattleFighterId } from "../../../../domain/battle/battleState";
import type { Trait } from "../../../../domain/battle/trait";

/** What the player has asked one of theirs to do with their next blow in place of a plain one: until that is ordered, or they think again. */
export class Asked {
  private last: { readonly fighterId: BattleFighterId; readonly trait: Trait } | null = null;

  /** What this one is to do; nothing for a plain blow. */
  of(fighterId: BattleFighterId): Trait | undefined {
    return this.last?.fighterId === fighterId ? this.last.trait : undefined;
  }

  /** Has them do this with their next blow; asked for once more, they strike a plain one after all. */
  turn(fighterId: BattleFighterId, trait: Trait): void {
    this.last = this.of(fighterId)?.id === trait.id ? null : { fighterId, trait };
  }

  /** Has everybody strike plain blows again; whether anybody was to do anything else. */
  drop(): boolean {
    const wasAny = this.last !== null;
    this.last = null;
    return wasAny;
  }
}
