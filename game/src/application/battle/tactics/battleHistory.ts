import type { BattleFighterId, SideId } from "../../../domain/battle/battleState";
import type { TacticalEvent } from "../../../domain/battle/tacticalEvents";
import type { Step } from "../../../domain/steps";
import { wayTo } from "../../../domain/steps";
import type { PastMomentModel } from "../../view/viewModel";
import type { TacticalIntent } from "./tacticalIntent";

export type PastTurnModel = PastMomentModel<TacticalIntent>;

/** The way back to earlier moments of the battle: before each of the player's turns that led to how it stands. */
export interface BattleHistoryModel {
  readonly heading: string;
  /** The way back from having just gone back; null after anything else. */
  readonly undo: PastTurnModel | null;
  /** The rounds the player has acted in, the latest first, each with its turns, the latest first. */
  readonly rounds: readonly { readonly label: string; readonly moments: readonly PastTurnModel[] }[];
  /** With everyone set down, before the battle began; null until it has. */
  readonly beginning: PastTurnModel | null;
}

/** One of the player's turns: the step after which it was theirs to take, and the fighter who then acted. */
interface Turn {
  readonly step: number;
  readonly round: number;
  readonly fighterId: BattleFighterId;
}

/** What led to how the battle stands, as the player looks back on it. */
interface PastBattle {
  readonly names: ReadonlyMap<BattleFighterId, string>;
  readonly setDown: number | null;
  readonly turns: readonly Turn[];
}

/** The moments of a battle its player may go back to, worked out of its steps. */
export function battleHistory(steps: readonly Step<TacticalEvent>[], sideId: SideId): BattleHistoryModel {
  const { names, setDown, turns } = lookBack(steps, sideId);
  const rounds = [...new Set(turns.map(({ round }) => round))].reverse();
  const last = steps.at(-1);
  return {
    heading: "Go back",
    undo: last?.events[0]?.type === "wentBack" ? moment(last.number - 1, "As it was before going back") : null,
    rounds: rounds.map((round) => ({
      label: `Round ${round}`,
      moments: turns.filter((turn) => turn.round === round).reverse().map(({ step, fighterId }) => moment(step, `Before ${names.get(fighterId) ?? fighterId} acted`)),
    })),
    beginning: setDown === null ? null : moment(setDown, "Before the battle began"),
  };
}

function lookBack(steps: readonly Step<TacticalEvent>[], sideId: SideId): PastBattle {
  const names = new Map<BattleFighterId, string>();
  const ours = new Set<BattleFighterId>();
  const turns: Turn[] = [];
  let setDown: number | null = null;
  let round = 0;
  /** The step that gave the player the turn they have now; null while it is the enemy's. */
  let given: number | null = null;
  for (const { number, events } of wayTo(steps, steps.length, "battleOpened")) {
    for (const event of events) {
      switch (event.type) {
        case "battleOpened":
          for (const fighter of [...event.battle.reserve, ...event.battle.battle.fighters]) {
            names.set(fighter.id, fighter.name);
            if (fighter.sideId === sideId) ours.add(fighter.id);
          }
          break;
        case "battleStarted":
          setDown = number - 1;
          break;
        case "roundStarted":
          round = event.round;
          given = event.sideId === sideId ? number : null;
          break;
        case "activationEnded":
          given = event.next === sideId ? number : null;
          break;
        case "activated":
          if (given === null || !ours.has(event.fighterId)) break;
          // Another fighter may be chosen to act while the first has done nothing: it is still the same turn.
          if (turns.at(-1)?.step === given) turns.pop();
          turns.push({ step: given, round, fighterId: event.fighterId });
          break;
        default:
      }
    }
  }
  return { names, setDown, turns };
}

function moment(step: number, label: string): PastTurnModel {
  return { step, label, actions: [{ label: "Go back", intent: { type: "goBack", to: step }, enabled: true, reason: null }] };
}
