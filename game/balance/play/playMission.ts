import { createCampaign } from "../../src/application/newCampaign.ts";
import type { MissionDefinition } from "../../src/domain/model/mission.ts";
import type { BandStart } from "../../src/domain/rules/bandStart.ts";
import { allOfHell } from "./allOfHell.ts";
import { withBehindThem } from "./behindThem.ts";
import type { MissionJob, MissionTale } from "./job.ts";
import type { Campaign } from "./onAMission.ts";
import { goOnMission, must } from "./onAMission.ts";
import type { World } from "./world.ts";

/** More gold than any team is paid, so that what is paid is what is due. */
const PLENTY = 100_000;
/** How far the dice of a battle are from those of its campaign. */
export const BATTLE_DICE = 7919;

/** A band made up of these alone, each with so much experience, about to go on its opening fight or at home. */
const bandOf = (team: readonly string[], experience: number, fightsFirst: boolean): BandStart => ({
  id: "team",
  name: "Team",
  note: "Whoever is to be tried.",
  roster: () => team.map((recruitId, at) => ({ recruitId, name: `${recruitId} ${at + 1}` })),
  extraFunds: () => PLENTY,
  experience: () => experience,
  fightsFirst,
  campStands: true,
});

/** Plays one mission, whichever of the game's it is, with a band that may be offered it. */
export async function playMission(world: World, { warbandId, missionId, team, experience = 0, seed }: MissionJob): Promise<MissionTale> {
  const usual = world.context(world.dice(seed));
  const context = { ...usual, hell: allOfHell(usual.theme.hell) };
  const mission = context.missions.mission(missionId);
  if (!mission) throw new Error(`There is no mission "${missionId}"`);
  // Whoever is to be brought home is one more of the band, and stays behind.
  const band = mission.rescue ? [...team, ...team.slice(0, 1)] : team;
  const state = withBehindThem(context, createCampaign(context, warbandId, bandOf(band, experience, mission === context.missions.opening)), mission);
  const session = world.open(context, state);
  buildWhatItTakes({ context, session }, mission);
  return goOnMission({ context, session, battles: world.battles(world.dice(seed * BATTLE_DICE)) }, missionId, state.warband.fighters.slice(0, team.length).map(({ id }) => id));
}

/** Has the band build what it needs before it can be sent there, so that every mission can be tried. */
function buildWhatItTakes({ context, session }: Omit<Campaign, "battles">, mission: MissionDefinition): void {
  const bar = context.missions.barTo(mission, session.state.warband, session.state.home);
  if (bar?.code === "noPlaceForRelic") must(session, { type: "raise", improvementId: bar.improvementId });
}
