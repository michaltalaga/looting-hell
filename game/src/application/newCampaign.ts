import type { CampaignState } from "../domain/model/campaign";
import { openLedger } from "../domain/model/campaign";
import type { HomeState } from "../domain/model/home";
import type { Warband } from "../domain/model/warband";
import { findRecruit, joinedBy } from "../domain/model/warband";
import type { CampaignContext } from "./campaignContext";
import { warbandTypeOf } from "./campaignContext";
import { newFighter } from "./fighterFactory";

const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** A fresh campaign: the warband type's starting roster, funds and buildings (the theme's funds where it names none). */
export function createCampaign(context: CampaignContext, warbandTypeId: string): CampaignState {
  const type = warbandTypeOf(context, warbandTypeId);
  const empty: Warband = {
    id: `wb-${Math.floor(context.random.next() * ID_RANGE).toString(ID_RADIX)}`,
    name: type.name,
    typeId: type.id,
    fighters: [],
    stash: [],
    battlesPlayed: 0,
    nextSerial: 1,
  };
  const warband = type.startingRoster.reduce((current, starter) => {
    const recruit = findRecruit(type, starter.recruitId);
    if (!recruit) throw new Error(`Starting roster names unknown recruit "${starter.recruitId}"`);
    return joinedBy(current, newFighter(current, recruit, starter.name));
  }, empty);
  const funds = type.startingFunds ?? context.theme.startingFunds;
  const home: HomeState = { levels: Object.fromEntries((type.startingBuildings ?? []).map((building) => [building.id, building.level])) };
  return {
    themeId: context.theme.id,
    warband,
    funds,
    home,
    phase: "camp",
    ledger: openLedger(funds),
    musterSelection: [],
    missionId: null,
    lastAftermath: null,
    battlesSinceUpkeep: 0,
  };
}
