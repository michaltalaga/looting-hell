import type { CampaignContext } from "../../src/application/campaignContext.ts";
import { applyEvents } from "../../src/domain/applyEvent.ts";
import type { StateEvent } from "../../src/domain/events.ts";
import type { CampaignState } from "../../src/domain/model/campaign.ts";
import type { MissionDefinition } from "../../src/domain/model/mission.ts";
import type { MissionBoard } from "../../src/domain/rules/missionBoard.ts";

/**
 * The campaign with all that a band has behind it by the time it is offered this mission: the missions that have to be done
 * first, with what it keeps of them, such as a permit; the drollery it is a part of; and, where it is to bring somebody home,
 * the last of the band in a bed in hell.
 */
export function withBehindThem(context: CampaignContext, state: CampaignState, mission: MissionDefinition): CampaignState {
  const { drolleries = [], mixUp } = context.theme;
  const [foe] = mixUp?.foes ?? [];
  const patient = state.warband.fighters.at(-1);
  return applyEvents(state, [
    ...missionsBefore(context.missions, mission).flatMap((done): StateEvent[] => [{ type: "missionDone", missionId: done.id }, ...keptOf(context, done)]),
    ...drolleries.filter(({ id }) => id === mission.drollery).map(({ id }): StateEvent => ({ type: "drollerySwitchedOn", drolleryId: id })),
    ...(mission.rescue && foe !== undefined && patient ? [{ type: "fighterSwapped", fighterId: patient.id, foe } as const] : []),
  ]);
}

/** Every mission that has to be done before this one is offered, the first of them first. */
function missionsBefore(missions: MissionBoard, { after = [] }: MissionDefinition): readonly MissionDefinition[] {
  const before = after.flatMap((id) => missions.mission(id) ?? []);
  return [...new Set(before.flatMap((mission) => [...missionsBefore(missions, mission), mission]))];
}

/** What a mission pays that a band keeps for good. */
function keptOf({ theme }: CampaignContext, { reward }: MissionDefinition): readonly StateEvent[] {
  return reward.filter(({ lootId }) => theme.loot.some(({ id, kept }) => id === lootId && kept)).map(({ lootId, min }) => ({ type: "lootKept", lootId, amount: min }));
}
