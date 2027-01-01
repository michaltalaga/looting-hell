import type { CampaignState } from "../../domain/model/campaign";
import type { DistrictNow, LevelNow, WayDown } from "../../domain/rules/hellMap";
import type { CampaignContext } from "../campaignContext";
import { thingsFor } from "../campGrowth";
import { dangerOf, MOST_DANGER } from "../danger";
import { missionsOffered } from "../queries";
import type { BelowModel, DistrictModel, LevelModel, MapScreenModel, WayDownModel } from "../view/mapScreenModel";
import { campModel } from "./campModel";
import { commandAction } from "./commandAction";
import { missionCard } from "./missionModel";
import { backHome, lootName } from "./words";

/** The map of hell as far as the band knows it, spread out in the camp: the levels it gets into with what goes on now in their districts, each to be gone to, and the way further down, but never what lies there. */
export function mapModel(state: CampaignState, context: CampaignContext): MapScreenModel {
  const { levels, below } = context.hell.knownTo(state.warband);
  return {
    kind: "map",
    camp: campModel(state, context),
    heading: context.theme.skin.phaseNames.map,
    levels: levels.map((now) => levelModel(now, state, context)),
    below: below && belowModel(below, state, context),
    back: commandAction(backHome(context), { type: "goTo", phase: "camp" }, state, context),
  };
}

function levelModel({ level, districts }: LevelNow, state: CampaignState, context: CampaignContext): LevelModel {
  return { levelId: level.id, name: level.name, about: level.about, districts: districts.map((district) => districtModel(district, state, context)) };
}

function belowModel(way: WayDown, state: CampaignState, context: CampaignContext): BelowModel {
  return {
    levelId: way.levelId,
    way: way.isFound ? wayDownModel(way, state, context) : null,
    unknown: { heading: "Further down", about: "The map goes on, but it is folded up, and the seal on it is black with soot. Whoever goes looting here often enough may find out what breaks it." },
  };
}

function wayDownModel({ levelId, barrier: { words, why, lootId }, canOpen }: WayDown, state: CampaignState, context: CampaignContext): WayDownModel {
  return {
    heading: "A way further down",
    barrier: words,
    key: { lootId, name: lootName(context, lootId), isKept: canOpen },
    why,
    where: canOpen ? null : whereToBeHad(lootId, state, context),
    open: commandAction("Press the relic to it", { type: "openWay", levelId }, state, context),
  };
}

function whereToBeHad(lootId: string, state: CampaignState, context: CampaignContext): string {
  const mission = missionsOffered(context, state).find(({ reward }) => reward.some((line) => line.lootId === lootId));
  return mission ? `To be had on the board of missions: ${mission.name}.` : "Nobody has word of where it is.";
}

function districtModel({ district, raid }: DistrictNow, state: CampaignState, context: CampaignContext): DistrictModel {
  const danger = dangerOf(raid.guards, context);
  const [sought] = thingsFor(raid.id, context, state);
  return {
    districtId: district.id,
    name: district.name,
    about: district.about,
    raid: { ...missionCard(raid, state, context), action: commandAction("Go there", { type: "chooseMission", missionId: raid.id }, state, context) },
    sought: sought === undefined ? null : { lootId: sought, name: lootName(context, sought) },
    danger: { marks: danger, of: MOST_DANGER, label: `Danger ${danger} of ${MOST_DANGER}` },
  };
}
