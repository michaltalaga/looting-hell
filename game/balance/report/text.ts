import type { CampaignStudy } from "../studies/campaigns.ts";
import type { FighterStudy } from "../studies/fighters.ts";
import type { MissionStudy } from "../studies/missions.ts";
import type { BandStudy } from "../studies/studyBand.ts";
import type { WithoutStudy } from "../studies/without.ts";
import { TARGETS } from "../targets.ts";
import { table } from "./table.ts";
import { JUDGEMENTS, percent, ranged, signed, tenths, whole } from "./words.ts";

/** Homecomings told of one by one: every fifth, and the last. */
const TELLS_EVERY = 5;

/** What was found out about a warband, to be read: first how it lies to what is wanted, then why. */
export function textOf(study: BandStudy): string {
  const [first] = study.campaigns;
  return [
    `# ${study.name}`,
    ...(first ? [headline(first)] : []),
    `## Fighters: who is worth their price\n${fighters(study.fighters)}`,
    ...(first ? [`## Missions, as the ${first.styleId} player picks them\n${missions(study.missions)}`, `## Gold a mission, with what is spent at home\n${gold(first)}`, `## How bands stand as they come home\n${homecomings(first)}`] : []),
    ...(study.without.length > 0 ? [`## Without them: who is missed\n${without(study.without)}`] : []),
    ...(study.campaigns.length > 1 ? [`## Other ways to play\n${styles(study.campaigns)}`] : []),
  ].join("\n\n");
}

export function headline({ campaigns, missions: length, broke, brokeIs, brokeAfter, wanting, wantingIs, won, expected, teamSize, fell, died }: CampaignStudy): string {
  const wanted = ({ least, most }: { readonly least: number; readonly most: number }) => `wanted: ${percent(least)}–${percent(most)}`;
  return [
    `Goes broke:            ${ranged(broke, percent)} of ${campaigns} campaigns of ${length} missions. ${JUDGEMENTS[brokeIs]} (${wanted(TARGETS.broke)})${brokeAfter ? `. The first after ${brokeAfter.first} missions, the usual one after ${brokeAfter.middle}` : ""}`,
    `Something still dear:  ${ranged(wanting, percent)} of the time. ${JUDGEMENTS[wantingIs]} (${wanted(TARGETS.wanting)})`,
    `Missions:              ${percent(won)} won (the player expected ${percent(expected)}), ${tenths(teamSize)} go, ${tenths(fell)} fall and ${died.toFixed(2)} die on each`,
  ].join("\n");
}

function fighters(studies: readonly FighterStudy[]): string {
  const row = ({ name, hireable, strength, cost, fairCost, worth, wage, fairWage, wageWorth, falls, felled }: FighterStudy) => [
    name,
    ranged(strength, (number) => number.toFixed(2)),
    ...(hireable ? [whole(cost), ranged(fairCost, whole), worth, whole(wage.mission), ranged(fairWage, whole), wageWorth] : ["", "not hired", "", whole(wage.mission), "", ""]),
    percent(falls),
    tenths(felled),
  ];
  return table([["", "strength", "cost", "for its strength", "", "paid", "for its strength", "", "falls", "fells"], ...studies.map(row)]);
}

function missions(studies: readonly MissionStudy[]): string {
  const row = ({ name, takes, chosen, went }: MissionStudy) => [name, tenths(takes.even), tenths(takes.surely), percent(chosen), ...(went ? [percent(went.won), tenths(went.teamSize), tenths(went.fell), went.died.toFixed(2), signed(went.left)] : ["", "", "", "", ""])];
  return table([["", "usual fighters to win half", "9 in 10", "picked", "won", "go", "fall", "die", "brings"], ...studies.map(row)]);
}

function gold({ gold: each }: CampaignStudy): string {
  return table(Object.entries(each).toSorted(([, one], [, other]) => other - one).map(([kind, amount]) => [kind, signed(amount)]));
}

function homecomings(study: CampaignStudy): string {
  const told = study.homecomings.filter(({ mission }, at, all) => mission % TELLS_EVERY === 0 || at === all.length - 1);
  const rows = told.map(({ mission, going, funds, fighters: band, hurt }) => [whole(mission), percent(going), whole(funds.poor), whole(funds.middle), whole(funds.rich), tenths(band), tenths(hurt)]);
  return table([["missions gone on", "still going", "gold of the poorest tenth", "of the middle one", "of the richest tenth", "fighters", "hurt"], ...rows]);
}

function without(studies: readonly WithoutStudy[]): string {
  return table([["", "goes on", "goes broke without", "won", "a mission leaves less, of all it brings in", ""], ...studies.map(({ name, goes, broke, won, lost, missed }) => [name, percent(goes), ranged(broke, percent), percent(won), ranged(lost, percent), missed])]);
}

function styles(studies: readonly CampaignStudy[]): string {
  return table([["", "goes broke", "something still dear", "won", "die"], ...studies.map(({ styleId, broke, wanting, won, died }) => [styleId, ranged(broke, percent), ranged(wanting, percent), percent(won), died.toFixed(2)])]);
}
