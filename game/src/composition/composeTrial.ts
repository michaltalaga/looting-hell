import type { MovementId } from "../application/options/movementChoice";
import type { TacticalView } from "../application/view/battle/tacticalView";
import type { Pace } from "../domain/battle/pace";
import type { BattleObjective } from "../domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import { referencesOf } from "../domain/model/abilities";
import type { TerrainType } from "../domain/model/battlefield";
import type { Theme } from "../domain/model/theme";
import { everyMissionOf } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { RepeatableRandom } from "../domain/ports/randomSource";
import type { MoodChoice } from "../presentation/battle/tactics/moodPicker";
import type { PlaceChoice } from "../presentation/battle/tactics/placePicker";
import { rivalId } from "../rules/battle/enemies/rivalBand";
import type { ComposedTactics } from "./composeTactics";
import { composeTactics } from "./composeTactics";
import { FIELDS_FOR } from "./battleGrounds";
import { lookPicture } from "./lookPictures";
import type { Mood } from "./looksByMood";
import { THEME, TRIAL_BANDS, TRIAL_TERRAINS, TRIAL_WEAPONS } from "./theme";

/** How many fighters a side may bring: its dressed figures and hell's creatures once, or every figure there is, as many as two whole bands would. */
export const TRIAL_BAND_SIZES = [14, 20] as const;
/** The most a side may bring when the address asks for more than is on offer, as the performance check does. */
export const MOST_A_SIDE = 50;
/** What in the address picks the size of the bands, the place and its mood, who stands first in the player's band and in the enemy's, and how many of the enemy are behind what is to be broken down there. */
export const TRIAL_CHOICES = { size: "fighters", place: "place", mood: "mood", first: "first", against: "against", behind: "behind" } as const;

/** The moods a place is offered in, the first unless another is asked for. */
export const TRIAL_MOODS: readonly MoodChoice<Mood>[] = [{ id: "grimdark", name: "Grimdark" }, { id: "bright", name: "Bright" }];

/** The places on offer, each with its picture in this mood. */
export function trialPlaces(mood: Mood): readonly PlaceChoice[] {
  return TRIAL_TERRAINS.map(({ id, name }) => ({ id, name, picture: lookPicture(`places/${mood}/${id}`) }));
}

/** The trial battle's theme: the game's own scenery and weapons, with these bands, in one of its places. */
const themeAt = (place: TerrainType, bands: readonly WarbandType[]): Theme => ({
  ...THEME,
  id: "trial-battle",
  name: "Trial battle",
  warbandTypes: bands,
  equipment: [...THEME.equipment, ...TRIAL_WEAPONS],
  battlefield: { props: THEME.battlefield?.props ?? [], terrains: [place] },
});

/** What is to be broken down in a place, where the theme has a mission about that: a gate that stands shut there is no scenery. This many of the enemy come out of the door in it, from the first blow on. */
function barredBy({ id }: TerrainType, behind: number): BattleObjective | undefined {
  const waiting = Array.from({ length: behind }, (_, index) => ({ who: rivalId(index), after: 0 }));
  return everyMissionOf(THEME).flatMap(({ terrains = [], objective }) => (objective?.type === "break" && terrains.includes(id) ? [{ ...objective, behind: waiting }] : []))[0];
}

/** The band with this one before the figures picked for it, if somebody is asked for. */
const ledBy = (first: RecruitType | null, band: WarbandType): WarbandType => (first ? { ...band, recruits: [first, ...band.recruits] } : band);

/** What only the host can give the trial battle: its size and place, how fighters move there, where the panels go, the dice, and what follows it. */
export interface TrialHost {
  readonly fightersASide: number;
  /** Who stands first in the player's band, before the figures picked for it, if somebody is asked for. */
  readonly first?: RecruitType | null;
  /** The same for the enemy's. */
  readonly against?: RecruitType | null;
  /** How many of the enemy, the first of them on, are behind what is to be broken down in that place; nobody, unless told otherwise. */
  readonly behind?: number;
  readonly place: TerrainType;
  /** Anywhere, unless told otherwise. */
  readonly movement?: MovementId;
  readonly view: TacticalView;
  readonly random: RepeatableRandom;
  /** How fast fighters go their ways now. */
  readonly pace?: () => Pace;
  /** Whether the player may go back to earlier moments of the battle. */
  readonly goesBack?: boolean;
  readonly finish: () => void;
}

/** A battle between two bands picked for it, by the game's own rules; nothing of it reaches a campaign. */
export function composeTrial({ fightersASide, first = null, against = null, behind = 0, place, movement = "free", ...host }: TrialHost): ComposedTactics {
  const [picked, ...rivals] = TRIAL_BANDS as readonly [WarbandType, ...WarbandType[]];
  const own = ledBy(first, picked);
  const theme = themeAt(place, [own, ...rivals.map((band) => ledBy(against, band))]);
  return composeTactics({ roster: rosterOf(own, fightersASide), objective: barredBy(place, behind), ...host, theme, fields: FIELDS_FOR[movement](theme), leaveLabels: { won: "Fight again", lost: "Fight again" } });
}

/** The band size asked for in the address (`?fighters=12`), if a side may bring that many; else the smallest on offer. */
export function bandSizeFrom(search: string): number {
  const asked = Number(new URLSearchParams(search).get(TRIAL_CHOICES.size));
  return Number.isInteger(asked) && asked >= 1 && asked <= MOST_A_SIDE ? asked : TRIAL_BAND_SIZES[0];
}

/** How many of the enemy the address has behind the gate (`?behind=1`), where the place has one; else nobody. */
export function behindFrom(search: string): number {
  const asked = Number(new URLSearchParams(search).get(TRIAL_CHOICES.behind));
  return Number.isInteger(asked) && asked > 0 ? Math.min(asked, MOST_A_SIDE) : 0;
}

/** The fighter type asked for in the address (`?first=archer`, and `?against=looter` for the enemy's), any of the game's, to try a weapon or what somebody can do; else nobody. */
export function firstFrom(search: string, whose: "first" | "against" = "first"): RecruitType | null {
  const asked = new URLSearchParams(search).get(TRIAL_CHOICES[whose]);
  return THEME.warbandTypes.flatMap(({ recruits }) => recruits).find(({ id }) => id === asked) ?? null;
}

/** The mood asked for in the address (`?mood=bright`), else the one last chosen, else the first. */
export function moodFrom(search: string, remembered: string | null): Mood {
  const asked = new URLSearchParams(search).get(TRIAL_CHOICES.mood);
  const offered = (wanted: string | null) => TRIAL_MOODS.find(({ id }) => id === wanted);
  return (offered(asked) ?? offered(remembered) ?? (TRIAL_MOODS[0] as MoodChoice<Mood>)).id;
}

/** The place asked for in the address (`?place=farm`), any of the game's beside those on offer, to try what there is only there; else the first. */
export function placeFrom(search: string): TerrainType {
  const asked = new URLSearchParams(search).get(TRIAL_CHOICES.place);
  return [...TRIAL_TERRAINS, ...(THEME.battlefield?.terrains ?? [])].find(({ id }) => id === asked) ?? (TRIAL_TERRAINS[0] as TerrainType);
}

/** A roster of this many fighters, the band's kinds in turn. */
function rosterOf(band: WarbandType, count: number): BattleReadyRoster {
  const members = Array.from({ length: count }, (_, index) => ({ id: `${band.id}-${index + 1}`, kind: band.recruits[index % band.recruits.length] as RecruitType }));
  return {
    warbandId: band.id,
    warbandName: band.name,
    warbandTypeId: band.id,
    rating: 0,
    fighters: members.map(({ id, kind }) => ({ id, name: kind.name, recruitId: kind.id, stats: kind.stats, equipment: kind.equipment })),
    abilities: members.flatMap(({ id, kind }) => referencesOf(id, 1, kind.abilities)),
  };
}
