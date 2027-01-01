import type { CampaignState } from "../../domain/model/campaign";
import type { MissionDefinition, MissionGuards, RewardLine } from "../../domain/model/mission";
import { guardCount, guardKinds } from "../../domain/model/mission";
import { errandsOf } from "../campGrowth";
import type { CampaignContext } from "../campaignContext";
import { foeOf, hoardWorth, intelLevel } from "../queries";
import type { MissionCardModel } from "../view/missionCardModel";
import type { BadgeModel } from "../view/viewModel";
import { clientTerms, waitsFor } from "./clientModel";
import { OPENS_THE_WAY, opensNext } from "./relicsKept";
import { lootName, money } from "./words";

/** From this level of intel on, a mission's guards are counted, group by group. */
const SCOUTED = 1;
/** Rough words for how many guards there are: the first whose limit the count is within. */
const GUARD_NUMBERS: readonly { readonly upTo: number; readonly words: string }[] = [
  { upTo: 3, words: "a handful" },
  { upTo: 6, words: "a band" },
  { upTo: 9, words: "a large band" },
  { upTo: Number.POSITIVE_INFINITY, words: "a horde" },
];
const EN_DASH = "–";

/** A mission as it is written up: its reward, and its guards as much as the warband's scouts know. */
export function missionCard(mission: MissionDefinition, state: CampaignState, context: CampaignContext): MissionCardModel {
  const scouted = intelLevel(context, state) >= SCOUTED;
  const errand = errandsOf(context, state).find(({ raid }) => raid.id === mission.id);
  return {
    missionId: mission.id,
    name: mission.name,
    description: mission.description,
    reward: [...(mission.rescue && mission.objective ? [mission.objective.name] : []), ...(errand ? [`${lootName(context, errand.for.needs.lootId)} for the camp`] : []), ...mission.reward.map((line) => rewardWords(line, context)), ...(mission.hoard ? [`about ${money(hoardWorth(context, state, mission.hoard), context)}`] : [])],
    guards: scouted ? `${mission.guards.name}: ${guardCount(mission.guards)}` : roughGuards(mission.guards),
    guardGroups: scouted ? guardKinds(mission.guards).map((group) => ({ name: foeOf(context, group.foe).name, count: group.count })) : null,
    intel: intelBadge(scouted),
    client: errand ? waitsFor(errand, context) : clientTerms(mission, context),
    opens: opensWords(mission, state, context),
  };
}

/** What a relic that it pays is wanted for, once the band has found the way it opens. What lies behind that is not told. */
function opensWords({ reward }: MissionDefinition, { warband }: CampaignState, context: CampaignContext): string | null {
  return reward.some(({ lootId }) => opensNext(lootId, warband, context)) ? OPENS_THE_WAY : null;
}

/** "25–40 gold", or a thing's name, with how many when more than one. */
function rewardWords(line: RewardLine, context: CampaignContext): string {
  const loot = context.theme.loot.find((candidate) => candidate.id === line.lootId);
  const amount = line.min === line.max ? String(line.min) : `${line.min}${EN_DASH}${line.max}`;
  if (loot?.kind === "currency") return line.min === line.max ? money(line.min, context) : `${amount} ${context.theme.skin.currencyName}`;
  const name = lootName(context, line.lootId);
  return line.max > 1 ? `${name} ×${amount}` : name;
}

/** What a rough word from the road says of the guards: who they are, and about how many. */
function roughGuards(guards: MissionGuards): string {
  const count = guardCount(guards);
  const words = GUARD_NUMBERS.find((entry) => count <= entry.upTo)?.words ?? "";
  return `${guards.name}, ${words}`;
}

function intelBadge(scouted: boolean): BadgeModel {
  return scouted ? { text: "Scouted", tone: "green" } : { text: "Rough word", tone: "muted" };
}
