import { applyEvents } from "../domain/applyEvent";
import type { CampaignState } from "../domain/model/campaign";
import { openLedger } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import type { HomeState } from "../domain/model/home";
import type { Warband, WarbandType } from "../domain/model/warband";
import { findRecruit, joinedBy } from "../domain/model/warband";
import type { BandStart } from "../domain/rules/bandStart";
import type { CampaignContext } from "./campaignContext";
import { warbandTypeOf } from "./campaignContext";
import { newFighter } from "./fighterFactory";

const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/** A fresh campaign: the warband type's fighters, funds and buildings (the theme's funds where it names none), as the start chosen has them, at home or right before its opening fight. */
export function createCampaign(context: CampaignContext, warbandTypeId: string, start: BandStart): CampaignState {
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
  const warband = start.roster(type).reduce((current, starter) => {
    const recruit = findRecruit(type, starter.recruitId);
    if (!recruit) throw new Error(`Starting roster names unknown recruit "${starter.recruitId}"`);
    return joinedBy(current, newFighter(current, recruit, starter.name, context.ruleset.advancement));
  }, empty);
  const funds = fundsToStart(context, type, start);
  const opening = start.fightsFirst ? context.missions.opening : null;
  const built: HomeState = { levels: Object.fromEntries((type.startingBuildings ?? []).map((building) => [building.id, building.level])) };
  const home = start.campStands ? built : context.growthRulesFor(type.id).firstDay(built);
  const campaign: CampaignState = {
    themeId: context.theme.id,
    warband,
    funds,
    home,
    phase: opening ? "muster" : "camp",
    ledger: openLedger(funds),
    musterSelection: opening ? warband.fighters.map(({ id }) => id) : [],
    missionId: opening?.id ?? null,
    lastAftermath: null,
    battlesSinceUpkeep: 0,
  };
  return warband.fighters.reduce((current, fighter) => withPast(context, current, fighter, start.experience(context.random)), campaign);
}

/** What a band of this type sets out with in its coffer. */
export function fundsToStart(context: CampaignContext, type: WarbandType, start: BandStart): number {
  return (type.startingFunds ?? context.theme.startingFunds) + start.extraFunds(type);
}

/** The campaign with a fighter who has seen this much before it began, and has the levels that come with it. */
function withPast(context: CampaignContext, campaign: CampaignState, fighter: Fighter, experience: number): CampaignState {
  if (experience === 0) return campaign;
  const gains = context.ruleset.advancement.levelUps({ ...fighter, experience }, context.random);
  return applyEvents(campaign, [
    { type: "experienceGained", fighterId: fighter.id, amount: experience },
    ...gains.map((gain) => ({ type: "levelGained" as const, fighterId: fighter.id, ...gain })),
  ]);
}
