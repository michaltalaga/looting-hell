import type { EnemyKind } from "../../../domain/battle/ports/enemy";
import type { AbilityReference } from "../../../domain/model/abilities";
import { referencesOf } from "../../../domain/model/abilities";
import type { RecruitType, WarbandType } from "../../../domain/model/warband";
import type { RosterFighter } from "../../../domain/contracts/battleReadyRoster";
import { pickFrom } from "../../../domain/ports/randomSource";
import { armed } from "./arming";

/** The warband that no saved game knows, and what its fighters' ids begin with. */
export const RIVAL_WARBAND_ID = "rival";
/** The id of one of its fighters, by their place among them. */
export const rivalId = (index: number): string => `${RIVAL_WARBAND_ID}-${index + 1}`;
/** What is paid for each of them, as no mission pays for the battle. */
const PAID_FOR_EACH = 10;

/** Whoever else comes along: a band as large as the roster, of another warband's type where there is one. */
export const rivalBand: EnemyKind = ({ roster, theme, random }) => {
  const type = theme.warbandTypes.find((candidate) => candidate.id !== roster.warbandTypeId) ?? pickFrom(random, theme.warbandTypes);
  const band = bandOf(type, roster.fighters.length);
  return { name: type.name, kindsId: type.id, rating: roster.rating, fighters: armed(band.map(({ fighter }) => fighter), theme, band.flatMap(({ abilities }) => abilities)), paidForEach: PAID_FOR_EACH };
};

/** This many of a warband type, all new to it: its kinds of fighter in turn, named from its pool, with their kind's gear and what it can do. */
function bandOf(type: WarbandType, count: number): readonly { readonly fighter: RosterFighter; readonly abilities: readonly AbilityReference[] }[] {
  return Array.from({ length: count }, (_, index) => {
    const recruit = type.recruits[index % type.recruits.length] as RecruitType;
    const name = type.namePool[index % Math.max(1, type.namePool.length)] ?? recruit.name;
    const id = rivalId(index);
    return { fighter: { id, name, recruitId: recruit.id, stats: recruit.stats, equipment: recruit.equipment }, abilities: referencesOf(id, 1, recruit.abilities) };
  });
}
