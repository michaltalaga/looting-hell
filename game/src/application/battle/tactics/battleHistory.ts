import type { BattleFighterId, SideId } from "../../../domain/battle/battleState";
import type { TacticalEvent } from "../../../domain/battle/tacticalEvents";
import type { Step } from "../../../domain/steps";
import { wayTo } from "../../../domain/steps";
import type { PastMomentModel } from "../../view/viewModel";
import type { TacticalIntent } from "./tacticalIntent";

export type PastTurnModel = PastMomentModel<TacticalIntent>;

/** The way back to earlier moments of the battle: before each of the player's orders and turns that led to how it stands. */
export interface BattleHistoryModel {
  readonly heading: string;
  /** The way back from having just gone back; null after anything else. */
  readonly undo: PastTurnModel | null;
  /** The rounds the player has acted in, and the times they walked about freely between fights, the latest first, each with its turns or orders, the latest first. */
  readonly rounds: readonly { readonly label: string; readonly moments: readonly PastTurnModel[] }[];
  /** As the band came in; null until something has happened since. */
  readonly beginning: PastTurnModel | null;
}

/** One of the player's turns or orders: the step after which it was theirs to take, and who then acted or set out. */
interface Turn {
  readonly step: number;
  readonly doing: string;
}

/** A round of a fight, or a time of walking about freely, with what the player did in it. */
interface Stretch {
  readonly label: string;
  readonly turns: Turn[];
}

/** The step a battle opens with. */
const OPENING = 1;
const ON_FOOT = "On foot";

/** The moments of a battle its player may go back to, worked out of its steps. */
export function battleHistory(steps: readonly Step<TacticalEvent>[], sideId: SideId): BattleHistoryModel {
  const stretches = lookBack(steps, sideId);
  const last = steps.at(-1);
  return {
    heading: "Go back",
    undo: last?.events[0]?.type === "wentBack" ? moment(last.number - 1, "As it was before going back") : null,
    rounds: stretches
      .map(({ label, turns }) => ({ label, moments: turns.filter(({ step }) => step > OPENING).toReversed().map(({ step, doing }) => moment(step, `Before ${doing}`)) }))
      .filter(({ moments }) => moments.length > 0)
      .toReversed(),
    beginning: stretches.some(({ turns }) => turns.length > 0) ? moment(OPENING, "As your band came in") : null,
  };
}

function lookBack(steps: readonly Step<TacticalEvent>[], sideId: SideId): readonly Stretch[] {
  const names = new Map<BattleFighterId, string>();
  const ours = new Set<BattleFighterId>();
  const stretches: Stretch[] = [{ label: ON_FOOT, turns: [] }];
  const nameOf = (id: BattleFighterId) => names.get(id) ?? id;
  /** The step that gave the player the turn they have now; null while it is the enemy's, or nobody's. */
  let given: number | null = null;
  for (const { number, events } of wayTo(steps, steps.length, "battleOpened")) {
    for (const event of events) {
      const turns = (stretches.at(-1) as Stretch).turns;
      switch (event.type) {
        case "battleOpened":
          for (const fighter of event.battle.battle.fighters) {
            names.set(fighter.id, fighter.name);
            if (fighter.sideId === sideId) ours.add(fighter.id);
          }
          break;
        case "sent":
          turns.push({ step: number - 1, doing: `${someOf(event.ways.map(({ fighterId }) => nameOf(fighterId)))} set out` });
          break;
        case "fightEnded":
          given = null;
          stretches.push({ label: ON_FOOT, turns: [] });
          break;
        case "roundStarted":
          given = event.sideId === sideId ? number : null;
          stretches.push({ label: `Round ${event.round}`, turns: [] });
          break;
        case "activationEnded":
          given = event.next === sideId ? number : null;
          break;
        case "activated":
          if (given === null || !ours.has(event.fighterId)) break;
          // Another fighter may be chosen to act while the first has done nothing: it is still the same turn.
          if (turns.at(-1)?.step === given) turns.pop();
          turns.push({ step: given, doing: `${nameOf(event.fighterId)} acted` });
          break;
        case "deactivated":
          if (turns.at(-1)?.step === given) turns.pop();
          break;
        default:
      }
    }
  }
  return stretches;
}

/** The first of several by name, and how many more there are. */
function someOf([first = "", ...others]: readonly string[]): string {
  if (others.length === 0) return first;
  return others.length === 1 ? `${first} and ${others[0]}` : `${first} and ${others.length} others`;
}

function moment(step: number, label: string): PastTurnModel {
  return { step, label, actions: [{ label: "Go back", intent: { type: "goBack", to: step }, enabled: true, reason: null }] };
}
