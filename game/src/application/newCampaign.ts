import type { CampaignState } from "../domain/model/campaign";
import { openLedger } from "../domain/model/campaign";
import { EMPTY_HOME } from "../domain/model/home";
import type { Warband } from "../domain/model/warband";
import { findRecruit } from "../domain/model/warband";
import type { CampaignContext } from "./campaignContext";
import { warbandTypeOf } from "./campaignContext";
import { enlist } from "./fighterFactory";

const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** A fresh campaign: the warband type's starting roster, the theme's starting funds, an empty home. */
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
    return enlist(current, recruit, starter.name).warband;
  }, empty);
  const funds = context.theme.startingFunds;
  return {
    themeId: context.theme.id,
    warband,
    funds,
    home: EMPTY_HOME,
    phase: "camp",
    ledger: openLedger(funds),
    musterSelection: [],
    lastAftermath: null,
    battlesSinceUpkeep: 0,
  };
}
