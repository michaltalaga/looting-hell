import type { TacticalView } from "../application/battle/tactics/tacticalView";
import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import type { TerrainType } from "../domain/model/battlefield";
import type { Theme } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import { HellAtmosphere } from "../presentation/battle/babylon/atmosphere/hellAtmosphere";
import { DARK_LINES } from "../presentation/battle/babylon/cellOverlay";
import { litForTheViewer } from "../presentation/battle/babylon/fighterLight";
import { slabGround } from "../presentation/battle/babylon/slabGround";
import type { BoardLook } from "../presentation/battle/boardLook";
import type { OpeningSight } from "../presentation/battle/boardSight";
import { SightKeeper } from "../presentation/battle/boardSight";
import type { PlaceChoice } from "../presentation/battle/tactics/placePicker";
import { dressedFigures } from "../presentation/battle/dressedFigure";
import { IN_HAND } from "../presentation/battle/pixelFigure";
import { grimScenery } from "../presentation/battle/grimScenery";
import type { TrialFigures } from "../presentation/battle/trialFigure";
import { firstOf, trialFiguresFor3D, trialFiguresForPixels } from "../presentation/battle/trialFigure";
import { HexSpace } from "../rules/battle/hexSpace";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { DRESSED_MODELS } from "../themes/trialBattle/dressedModels";
import { TRIAL_BANDS, TRIAL_WEAPONS } from "../themes/trialBattle/trialBands";
import { TRIAL_TERRAINS } from "../themes/trialBattle/trialTerrains";
import type { LookSources, Setting3D } from "./boardLooks";
import { boardLooks, PIXELS_FLAT, PIXELS_IN_PERSPECTIVE } from "./boardLooks";
import type { ComposedTactics } from "./composeTactics";
import { composeTactics } from "./composeTactics";

/** How many fighters a side may bring: every dressed figure once, every figure once, and as many as two whole bands would. */
export const TRIAL_BAND_SIZES = [10, 16, 20] as const;
/** The look the trial battle opens in, ordinary 3D: it is there to judge it. */
export const FIRST_TRIAL_LOOK = "3d";
/** What in the address picks the size of the bands and the place. */
export const TRIAL_CHOICES = { size: "fighters", place: "place" } as const;
/** Where the places' pictures, taken in the trial itself, are served from, beside the page. */
const PLACE_PICTURES = "textures/places";

/** The places on offer, each with its picture. */
export const TRIAL_PLACES: readonly PlaceChoice[] = TRIAL_TERRAINS.map(({ id, name }) => ({ id, name, picture: `${PLACE_PICTURES}/${id}.webp` }));

/** The trial battle's theme: the game's own scenery and weapons, with the figures on trial for its bands, in one of its places. */
const themeAt = (place: TerrainType): Theme => ({
  ...LOOTING_HELL,
  id: "trial-battle",
  name: "Trial battle",
  warbandTypes: TRIAL_BANDS,
  equipment: [...LOOTING_HELL.equipment, ...TRIAL_WEAPONS],
  battlefield: { props: LOOTING_HELL.battlefield?.props ?? [], terrains: [place] },
});

/** What only the host can give the trial battle: its size and place, where the panels go, the dice, and what follows it. */
export interface TrialHost {
  readonly fightersASide: number;
  readonly place: TerrainType;
  readonly view: TacticalView;
  readonly random: RandomSource;
  readonly finish: () => void;
}

/** A battle on the hex board between two bands of the figures on trial, by the hex battle's own rules; nothing of it reaches a campaign. */
export function composeTrial({ fightersASide, place, view, random, finish }: TrialHost): ComposedTactics {
  return composeTactics({ roster: rosterOf(TRIAL_BANDS[0] as WarbandType, fightersASide), view, random, finish, theme: themeAt(place), leaveLabel: "Fight again" });
}

/** The smooth 3D look's board, cut out along its hexes and adrift in hell, as the pixel looks show theirs, its fighters lit so that the player sees them. It wears no art style chosen elsewhere: the figures are there to be judged as made. */
const ADRIFT_IN_HELL: Setting3D = { ground: slabGround((board) => new HexSpace(board)), atmosphere: (stage) => new HellAtmosphere(stage, { bloom: true }), lines: DARK_LINES, fighterLight: litForTheViewer };

const BY_SCRIPT = firstOf(dressedFigures(DRESSED_MODELS.pixel, IN_HAND), trialFiguresForPixels);
/** What the figures on trial are drawn as: in ordinary 3D, in pixel art (sculpted for it, where they have been), and in pixel art made by script alone. */
export const TRIAL_FIGURES = {
  smooth: firstOf(dressedFigures(DRESSED_MODELS.smooth), trialFiguresFor3D),
  pixel: firstOf(dressedFigures(DRESSED_MODELS.sculpted), BY_SCRIPT),
  pixelByScript: BY_SCRIPT,
} as const;

/** The pixel look that is offered a second time with the figures made by script alone, to compare them with those sculpted for pixels. */
const COMPARED_LOOK = "pixel-3";
const OLD_FIGURES = { id: `${COMPARED_LOOK}-old-figures`, name: "Pixel 3 old figures", picture: `textures/boards/${COMPARED_LOOK}-old-figures.webp` } as const;

/** The hex battle's looks, the pixel ones with and without perspective, each drawing the figures on trial as made for it, all opening on the same view; and one of them once more with the old figures. The scenery made grim, as the figures are, stands in ordinary 3D alone. */
export function trialLooks(sources: LookSources, opening: OpeningSight): readonly BoardLook[] {
  const looks = boardLooks(sources, { setting: ADRIFT_IN_HELL, sights: new SightKeeper(opening), depths: [PIXELS_FLAT, PIXELS_IN_PERSPECTIVE], smoothModels: grimScenery });
  return [
    ...looks.map((look) => drawing(look, look.id === FIRST_TRIAL_LOOK ? TRIAL_FIGURES.smooth : TRIAL_FIGURES.pixel)),
    ...looks.filter(({ id }) => id === COMPARED_LOOK).map((look) => ({ ...drawing(look, TRIAL_FIGURES.pixelByScript), ...OLD_FIGURES })),
  ];
}

/** A look that draws its fighters as these figures. */
function drawing(look: BoardLook, figures: TrialFigures): BoardLook {
  return { ...look, figureOf: ({ fighter }) => figures(fighter.recruitId) };
}

/** The band size asked for in the address (`?fighters=12`), if it is one on offer; else the smallest. */
export function bandSizeFrom(search: string): number {
  const asked = Number(new URLSearchParams(search).get(TRIAL_CHOICES.size));
  return TRIAL_BAND_SIZES.find((size) => size === asked) ?? TRIAL_BAND_SIZES[0];
}

/** The place asked for in the address (`?place=farm`), if it is one on offer; else the first. */
export function placeFrom(search: string): TerrainType {
  const asked = new URLSearchParams(search).get(TRIAL_CHOICES.place);
  return TRIAL_TERRAINS.find(({ id }) => id === asked) ?? (TRIAL_TERRAINS[0] as TerrainType);
}

/** A roster of this many fighters, the band's kinds in turn. */
function rosterOf(band: WarbandType, count: number): BattleReadyRoster {
  return {
    warbandId: band.id,
    warbandName: band.name,
    warbandTypeId: band.id,
    rating: 0,
    fighters: Array.from({ length: count }, (_, index) => {
      const kind = band.recruits[index % band.recruits.length] as RecruitType;
      return { id: `${band.id}-${index + 1}`, name: kind.name, recruitId: kind.id, stats: kind.stats, equipment: kind.equipment };
    }),
    abilities: [],
  };
}
