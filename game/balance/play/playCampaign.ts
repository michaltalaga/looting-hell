import { STANDARD_COMMAND_HANDLERS, handle } from "../../src/application/commands/handlers.ts";
import { createCampaign } from "../../src/application/newCampaign.ts";
import { bestPlan } from "../player/plan.ts";
import type { Seat } from "../player/seat.ts";
import { styleOf } from "../player/styles.ts";
import { spendAtHome } from "./atHome.ts";
import type { CampaignJob, CampaignMission, CampaignTale } from "./job.ts";
import type { Campaign } from "./onAMission.ts";
import { goOnMission } from "./onAMission.ts";
import { BATTLE_DICE } from "./playMission.ts";
import { startWithout } from "./startWithout.ts";
import type { World } from "./world.ts";

/** A campaign from its beginning, played by the game's own commands and by its rules alone, until its time is up or nobody can go anywhere any more. */
export async function playCampaign(world: World, { warbandId, styleId, without, practice, missions, seed }: CampaignJob): Promise<CampaignTale> {
  const context = world.context(world.dice(seed));
  const session = world.open(context, createCampaign(context, warbandId, without === null ? world.start : startWithout(world.start, without)));
  const campaign: Campaign = { context, session, battles: world.battles(world.dice(seed * BATTLE_DICE)) };
  const style = styleOf(styleId);
  const seat = (): Seat => ({ context, state: session.state, practice, style, without, foresee: (command) => handle(STANDARD_COMMAND_HANDLERS, session.state, command, context) });
  const told: CampaignMission[] = [];
  while (told.length < missions) {
    const home = spendAtHome(seat, campaign);
    const plan = bestPlan(seat());
    if (!plan) return { missions: told, isStuck: true };
    told.push({ ...(await goOnMission(campaign, plan.missionId, plan.fighterIds)), home, expected: plan.winning });
  }
  return { missions: told, isStuck: false };
}
