import type { CampaignState } from "../../domain/model/campaign";
import type { HellBarrier } from "../../domain/model/hell";
import type { DistrictNow, LevelNow } from "../../domain/rules/hellMap";
import type { CampaignContext } from "../campaignContext";
import { dangerOf, MOST_DANGER } from "../danger";
import { missionsOffered } from "../queries";
import { campModel } from "./campModel";
import { commandAction } from "./commandAction";
import { missionCard } from "./missionModel";
import type { DistrictModel, LevelModel, MapScreenModel, ShutModel } from "./mapScreenModel";
import { backHome } from "./words";

/** The map of hell, spread out in the camp: every level, what bars the way to those that are shut, and what goes on now in the districts of the others, each to be gone to. */
export function mapModel(state: CampaignState, context: CampaignContext): MapScreenModel {
  return {
    kind: "map",
    camp: campModel(state, context),
    heading: context.theme.skin.phaseNames.map,
    levels: context.hell.levelsFor(state.warband).map((now) => levelModel(now, state, context)),
    back: commandAction(backHome(context), { type: "goTo", phase: "camp" }, state, context),
  };
}

function levelModel({ level, isOpen, districts }: LevelNow, state: CampaignState, context: CampaignContext): LevelModel {
  return {
    levelId: level.id,
    name: level.name,
    about: level.about,
    shut: isOpen || !level.barrier ? null : shutModel(level.barrier, state, context),
    districts: districts.map((district) => districtModel(district, state, context)),
  };
}

function shutModel({ words, relic, why, lootId }: HellBarrier, state: CampaignState, context: CampaignContext): ShutModel {
  const mission = missionsOffered(context, state).find(({ reward }) => reward.some((line) => line.lootId === lootId));
  return {
    barrier: words,
    key: `${relic} would open the way. ${why}`,
    where: mission ? `To be had on the board of missions: ${mission.name}.` : "Nobody has word of where it is.",
  };
}

function districtModel({ district, raid }: DistrictNow, state: CampaignState, context: CampaignContext): DistrictModel {
  const danger = dangerOf(raid.guards, context);
  return {
    districtId: district.id,
    name: district.name,
    about: district.about,
    raid: { ...missionCard(raid, state, context), action: commandAction("Go there", { type: "chooseMission", missionId: raid.id }, state, context) },
    danger: { marks: danger, of: MOST_DANGER, label: `Danger ${danger} of ${MOST_DANGER}` },
  };
}
