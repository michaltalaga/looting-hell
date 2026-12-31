import type { CampaignStep } from "../../domain/chronicle";
import type { DomainEvent, DomainEventType } from "../../domain/events";
import type { CampaignState, FundsReason } from "../../domain/model/campaign";
import type { PlayFacts, PlayRecorder, PlayStep } from "../../domain/ports/playRecorder";
import type { SessionEvent } from "../campaignSession";

/** What a step of the campaign was a part of. */
interface Around {
  readonly state: CampaignState;
  readonly step: CampaignStep;
}

/** What is told of an event of one type. */
type Telling<Type extends DomainEventType> = (event: Extract<DomainEvent, { type: Type }>, around: Around) => PlayStep;

/**
 * What is told of how a campaign is played, by what happened in it: a new thing to tell is a line here. A battle is told of only as
 * it begins and ends, by the `number` that its own log has too (docs/engineering/battle-log.md), which says all that went on in it.
 */
const TOLD: { readonly [Type in DomainEventType]?: Telling<Type> } = {
  campaignOpened: () => ({ name: "campaign begun" }),
  phaseChanged: ({ phase }) => ({ name: "screen opened", facts: { screen: phase } }),
  missionChosen: ({ missionId }) => ({ name: "mission chosen", facts: { mission: missionId } }),
  battleJoined: ({ missionId }, { state }) => ({ name: "battle begun", facts: { mission: missionId, number: state.warband.battlesPlayed + 1, team: teamOf(state) } }),
  battleRecorded: ({ aftermath: { missionId = null, outcome, objectiveMet = null, rounds, fighters, foundWay = false } }, { state, step }) => ({
    name: "battle over",
    facts: {
      mission: missionId,
      number: state.warband.battlesPlayed,
      outcome,
      objectiveMet,
      rounds,
      fought: fighters.length,
      fell: fighters.filter(({ takenOutBy }) => takenOutBy !== null).length,
      died: fighters.filter(({ died }) => died).length,
      foundWay,
      gained: gained(step),
    },
  }),
  fighterHired: ({ fighter: { recruitId } }, { step }) => ({ name: "fighter hired", facts: { fighter: recruitId, cost: spent(step, "hire") } }),
  fighterHealed: (_, { step }) => ({ name: "fighter healed", facts: { cost: spent(step, "heal") } }),
  improvementRaised: ({ improvementId, level }, { step }) => ({ name: "building raised", facts: { building: improvementId, level, cost: spent(step, "raise") } }),
  improvementRemoved: ({ improvementId }) => ({ name: "building removed", facts: { building: improvementId } }),
  lootKept: ({ lootId }) => ({ name: "relic kept", facts: { relic: lootId } }),
  wayOpened: ({ levelId }) => ({ name: "way opened", facts: { level: levelId } }),
};

/** Tells a recorder what happens in a campaign between its battles, and what the game refused, as that shows where it isn't understood. */
export const tellingSteps = (recorder: PlayRecorder) => (event: SessionEvent): void => {
  if (event.type === "commandRefused") recorder.note({ name: "order refused", facts: { order: event.command.type, why: event.refusal.code } });
  if (event.type !== "stateChanged") return;
  for (const happened of event.step.events) {
    const tell = TOLD[happened.type] as Telling<DomainEventType> | undefined;
    if (!tell) continue;
    const { name, facts } = tell(happened, event);
    recorder.note({ name, facts: { ...howItStands(event.state), ...facts } });
  }
};

/** How the band is doing as it happens. */
const howItStands = ({ funds, warband }: CampaignState): PlayFacts => ({ gold: funds, band: warband.fighters.length, battles: warband.battlesPlayed });

/** The types of those who set out. */
const teamOf = ({ musterSelection, warband }: CampaignState): readonly string[] => warband.fighters.filter(({ id }) => musterSelection.includes(id)).map(({ recruitId }) => recruitId);

const spent = ({ events }: CampaignStep, reason: FundsReason): number => sum(events.map((event) => (event.type === "fundsSpent" && event.reason === reason ? event.amount : 0)));
const gained = ({ events }: CampaignStep): number => sum(events.map((event) => (event.type === "fundsGained" ? event.amount : 0)));
const sum = (amounts: readonly number[]): number => amounts.reduce((total, amount) => total + amount, 0);
