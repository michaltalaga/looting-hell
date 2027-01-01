import { createCampaign } from "../../src/application/newCampaign.ts";
import type { BandStart } from "../../src/domain/rules/bandStart.ts";
import { allOfHell } from "./allOfHell.ts";
import type { MissionJob, MissionTale } from "./job.ts";
import type { Campaign } from "./onAMission.ts";
import { goOnMission, must } from "./onAMission.ts";
import type { World } from "./world.ts";

/** More gold than any team is paid, so that what is paid is what is due. */
const PLENTY = 100_000;
/** How far the dice of a battle are from those of its campaign. */
export const BATTLE_DICE = 7919;

/** A band made up of these alone, new to the trade. */
const bandOf = (team: readonly string[]): BandStart => ({
  id: "team",
  name: "Team",
  note: "Whoever is to be tried.",
  roster: () => team.map((recruitId, at) => ({ recruitId, name: `${recruitId} ${at + 1}` })),
  extraFunds: () => PLENTY,
  experience: () => 0,
  fightsFirst: false,
  campStands: true,
});

export async function playMission(world: World, { warbandId, missionId, team, seed }: MissionJob): Promise<MissionTale> {
  const usual = world.context(world.dice(seed));
  const context = { ...usual, hell: allOfHell(usual.theme.hell) };
  const state = createCampaign(context, warbandId, bandOf(team));
  const session = world.open(context, state);
  buildWhatItTakes({ context, session }, missionId);
  return goOnMission({ context, session, battles: world.battles(world.dice(seed * BATTLE_DICE)) }, missionId, state.warband.fighters.map(({ id }) => id));
}

/** Has the band build what it needs before it can be sent there, so that every mission can be tried. */
function buildWhatItTakes({ context, session }: Omit<Campaign, "battles">, missionId: string): void {
  const mission = context.missions.mission(missionId);
  const bar = mission && context.missions.barTo(mission, session.state.warband, session.state.home);
  if (bar?.code === "noPlaceForRelic") must(session, { type: "raise", improvementId: bar.improvementId });
}
