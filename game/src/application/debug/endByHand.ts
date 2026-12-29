import type { BattleFighter, BattleFighterId, SideId } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { TacticalCommand } from "../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../domain/battle/tacticalState";
import { fightersOf } from "../../domain/battle/tacticalState";
import type { InjuryDefinition } from "../../domain/rules/ruleset";
import type { EndByHandIntent, EndByHandModel, PickedFate } from "../view/battle/endByHandModel";

/** An injury to pick from for whoever falls. */
export type PickedInjury = Pick<InjuryDefinition, "id" | "name">;

/** What may become of a fighter: they stand to the end, or fall, to an injury or to whatever the dice say. */
interface Fate {
  readonly id: string;
  readonly name: string;
  readonly falls: boolean;
  readonly injuryId: string | null;
}

const STANDS: Fate = { id: "stands", name: "Stands", falls: false, injuryId: null };
const ROLLED: Fate = { id: "rolled", name: "Left to the dice", falls: true, injuryId: null };

/**
 * A battle's end as whoever is making the game wants it, to see what comes after without fighting for it: who wins, and what
 * becomes of each of the player's fighters. It holds what is picked until the battle is ended so; the battle does the ending.
 */
export class EndByHand {
  private readonly fates: readonly Fate[];
  private readonly picked = new Map<BattleFighterId, Fate>();
  private won = true;

  /** The injuries go from the gravest to the lightest, as a ruleset lists them; they are offered the other way round. */
  constructor(injuries: readonly PickedInjury[]) {
    this.fates = [STANDS, ROLLED, ...injuries.toReversed().map(({ id, name }) => ({ id, name, falls: true, injuryId: id }))];
  }

  pick(intent: EndByHandIntent): void {
    if (intent.type === "pickOutcome") {
      this.won = intent.won;
      return;
    }
    const fate = this.fates.find(({ id }) => id === intent.fateId);
    if (fate) this.picked.set(intent.fighterId, fate);
  }

  /** What there is to pick for a side's battle; null once it is over. */
  model(state: TacticalState, sideId: SideId): EndByHandModel | null {
    if (state.phase === "over") return null;
    return {
      heading: "End the battle",
      outcomes: [true, false].map((won) => ({ label: won ? "Victory" : "Defeat", isOn: won === this.won, intent: { type: "pickOutcome", won } })),
      fatesLabel: "What becomes of each",
      fates: fightersOf(state, sideId).map((fighter) => this.pickedFate(fighter)),
      end: "End the battle",
    };
  }

  /** The command that ends a side's battle as picked. In a victory the enemy falls to the last, after the side's own, as the last to fall is who the battle's end shows. */
  command(state: TacticalState, sideId: SideId): TacticalCommand {
    const enemies = state.battle.sides.find((side) => side.id !== sideId)?.id ?? "";
    const own = fightersOf(state, sideId).flatMap((fighter) => {
      const { falls, injuryId } = this.fateOf(fighter);
      return falls ? [[fighter.id, injuryId] as const] : [];
    });
    const beaten = this.won ? fightersOf(state, enemies).map(({ id }) => [id, null] as const) : [];
    return { type: "endAs", winnerId: this.won ? sideId : enemies, fallen: Object.fromEntries([...own, ...beaten]) };
  }

  private pickedFate(fighter: BattleFighter): PickedFate {
    const fate = this.fateOf(fighter);
    const possible = this.fates.filter(({ falls }) => falls || isStanding(fighter));
    return {
      fighterId: fighter.id,
      name: fighter.name,
      fate: fate.name,
      falls: fate.falls,
      choices: possible.map(({ id, name }) => ({ label: name, isOn: id === fate.id, intent: { type: "pickFate", fighterId: fighter.id, fateId: id } })),
    };
  }

  /** What is picked for a fighter; until something is, how they are now. Nobody already down stands up again. */
  private fateOf(fighter: BattleFighter): Fate {
    const fate = this.picked.get(fighter.id) ?? STANDS;
    return fate.falls || isStanding(fighter) ? fate : ROLLED;
  }
}
