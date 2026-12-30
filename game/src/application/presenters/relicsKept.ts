import { relicsOf } from "../../domain/model/warband";
import type { Warband } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import type { RelicModel } from "../view/relicModel";
import { lootName } from "./words";

/** What a relic is wanted for whose way the band has found: what lies behind that is not told. */
export const OPENS_THE_WAY = "Opens the way further down";
const UNKNOWN = "Nobody knows yet what it opens";

/** The relics a band keeps, in the order they came in. */
export const relicsKept = (warband: Warband, context: CampaignContext): readonly RelicModel[] => relicsOf(warband, context.theme.loot).map((lootId) => relicModel(lootId, warband, context));

/** Whether a relic opens the next way down, which the band has found. */
export function opensNext(lootId: string, warband: Warband, { hell }: CampaignContext): boolean {
  const { below } = hell.knownTo(warband);
  return below !== null && below.isFound && below.barrier.lootId === lootId;
}

function relicModel(lootId: string, warband: Warband, context: CampaignContext): RelicModel {
  const story = context.theme.loot.find(({ id }) => id === lootId)?.story;
  return { lootId, name: lootName(context, lootId), opens: whatItOpens(lootId, warband, context), story: story || null };
}

function whatItOpens(lootId: string, warband: Warband, context: CampaignContext): string {
  const opened = context.hell.knownTo(warband).levels.find(({ level }) => level.barrier?.lootId === lootId);
  if (opened) return `Opened the way to ${opened.level.name}`;
  return opensNext(lootId, warband, context) ? OPENS_THE_WAY : UNKNOWN;
}
