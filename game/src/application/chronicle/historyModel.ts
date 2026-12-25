import type { CampaignStep } from "../../domain/chronicle";
import type { DomainEvent, DomainEventType } from "../../domain/events";
import type { BattleOutcome } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { ActionModel, HistoryModel, PastMomentModel } from "../view/viewModel";
import { improvementName, missionName, money, plural } from "../view/words";

const HEADING = "Go back";
const OUTCOMES: Readonly<Record<BattleOutcome, string>> = { won: "Won", lost: "Lost", draw: "Drew" };

/** What the names in the steps of a campaign are. */
interface Names {
  readonly context: CampaignContext;
  readonly fighter: (fighterId: string) => string;
  /** The words for the moment gone back to at a step; null for one that isn't worth telling. */
  readonly moment: (step: number) => string | null;
}

type Told = { readonly [T in DomainEventType]: ((event: Extract<DomainEvent, { type: T }>, names: Names) => string | null) | null };

/** How each kind of event is told in the list of steps. Null for what goes without saying: it comes with another, or is only walking about. */
const TOLD: Told = {
  campaignOpened: () => "The beginning",
  fighterHired: ({ fighter }) => `Hired ${fighter.name}`,
  fighterHealed: ({ fighterId }, names) => `Healed ${names.fighter(fighterId)}`,
  improvementRaised: ({ improvementId, level }, names) => `${improvementName(names.context, improvementId)}, level ${level}`,
  battleJoined: ({ missionId }, names) => `Set out: ${missionId === null ? "a battle" : missionName(names.context, missionId)}`,
  battleRecorded: ({ aftermath }, names) => `${OUTCOMES[aftermath.outcome]}: ${aftermath.missionId ? missionName(names.context, aftermath.missionId) : aftermath.opponentName}`,
  ledgerOpened: () => "Home, everyone paid",
  momentKept: ({ name }) => name,
  fundsGained: ({ reason, amount }, names) => (reason === "grant" ? `Added ${money(amount, names.context)}` : null),
  fighterUpdated: () => "Fighters changed in the editor",
  wentBack: ({ to }, names) => {
    const target = names.moment(to);
    return target === null ? null : `Went back to: ${target}`;
  },
  fundsSpent: null,
  fighterMended: null,
  fighterWounded: null,
  fighterScarred: null,
  fighterDied: null,
  experienceGained: null,
  levelGained: null,
  leaderSucceeded: null,
  wagesOwed: null,
  improvementLowered: null,
  improvementBuilt: null,
  improvementFinished: null,
  missionChosen: null,
  musterChanged: null,
  phaseChanged: null,
};

/** The moments of the campaign the player can go back to: the last battle, those they saved under a name, and every step worth telling. */
export function historyModel(steps: readonly CampaignStep[], state: CampaignState, context: CampaignContext): HistoryModel {
  const names = namesIn(steps, context);
  const latestFirst = [...steps].reverse();
  const battle = latestFirst.find(({ events }) => isBattle(events));
  return {
    heading: HEADING,
    fightAgain: battle ? fightAgain(battle.number, "Fight the last battle again") : null,
    keep: { label: "Save this moment", name: nameFor(state, context) },
    kept: told(latestFirst.filter(({ events }) => isKept(events)), names),
    earlierLabel: "Every step so far",
    earlier: told(latestFirst.filter(({ number, events }) => number !== state.steps && !isKept(events)), names),
  };
}

/** Those of the steps worth telling, each as a moment to go back to. */
function told(steps: readonly CampaignStep[], names: Names): readonly PastMomentModel[] {
  return steps.flatMap((step) => {
    const label = labelOf(step.events, names);
    return label === null ? [] : [moment(step, label)];
  });
}

function moment(step: CampaignStep, label: string): PastMomentModel {
  return { step: step.number, label, at: step.at, action: isBattle(step.events) ? fightAgain(step.number, "Fight again") : goBack(step.number) };
}

function goBack(to: number): ActionModel {
  return { label: "Go back", intent: { type: "goBack", to }, enabled: true, reason: null };
}

function fightAgain(step: number, label: string): ActionModel {
  return { label, intent: { type: "fightAgain", step }, enabled: true, reason: null };
}

function isBattle(events: readonly DomainEvent[]): boolean {
  return events.some((event) => event.type === "battleJoined");
}

function isKept(events: readonly DomainEvent[]): boolean {
  return events.some((event) => event.type === "momentKept");
}

/** What a step is called: by the first of its events worth telling. */
function labelOf(events: readonly DomainEvent[], names: Names): string | null {
  for (const event of events) {
    const label = tell(event, names);
    if (label !== null) return label;
  }
  return null;
}

function tell<T extends DomainEventType>(event: Extract<DomainEvent, { type: T }>, names: Names): string | null {
  const words = TOLD[event.type as T] as ((event: Extract<DomainEvent, { type: T }>, names: Names) => string | null) | null;
  return words === null ? null : words(event, names);
}

function namesIn(steps: readonly CampaignStep[], context: CampaignContext): Names {
  const joined = steps.flatMap(({ events }) => events.flatMap((event) => (event.type === "campaignOpened" ? event.campaign.warband.fighters : event.type === "fighterHired" ? [event.fighter] : [])));
  const fighters = new Map(joined.map(({ id, name }) => [id, name]));
  const names: Names = {
    context,
    fighter: (fighterId) => fighters.get(fighterId) ?? "a fighter",
    moment: (step) => {
      const events = steps[step - 1]?.events ?? [];
      const [first] = events;
      if (first?.type === "wentBack") return names.moment(first.to);
      // A battle gone back to is joined again at once, which is a step of its own.
      return isBattle(events) ? null : labelOf(events, names);
    },
  };
  return names;
}

/** A name to offer for this moment, which the player may change. */
function nameFor(state: CampaignState, context: CampaignContext): string {
  const { battlesPlayed } = state.warband;
  if (state.phase === "muster" && state.missionId) return `Before ${missionName(context, state.missionId)}`;
  if (state.phase === "aftermath" && state.lastAftermath?.missionId) return `After ${missionName(context, state.lastAftermath.missionId)}`;
  return battlesPlayed === 0 ? "Before the first battle" : `After ${plural(battlesPlayed, "battle", "battles")}`;
}
