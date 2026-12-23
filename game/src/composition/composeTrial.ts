import type { TacticalView } from "../application/battle/tactics/tacticalView";
import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import type { Mood } from "../domain/model/battlefield";
import type { Theme } from "../domain/model/theme";
import type { RecruitType, WarbandType } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import type { BoardLook } from "../presentation/battle/boardLook";
import { trialFigureOf } from "../presentation/battle/trialFigure";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS, TRIAL_WEAPONS } from "../themes/trialBattle/trialBands";
import type { LookSources } from "./boardLooks";
import { boardLooks } from "./boardLooks";
import type { ComposedTactics } from "./composeTactics";
import { composeTactics } from "./composeTactics";

/** How many fighters a side may bring: every figure once, twice, and as many as two whole bands would. */
export const TRIAL_BAND_SIZES = [6, 12, 20] as const;
/** The look the trial battle opens in: it is there to judge ordinary 3D. */
export const FIRST_TRIAL_LOOK = "3d";
/** The game's plain battlefields, none of them in hell. */
const TERRAINS = new Set(["village", "woods", "open-field"]);
/** An overcast day in place of the game's nights, so the figures can be judged. */
const DAY: Mood = { sky: "#8795a3", fog: "#8c9294", darkness: 0 };

/** The trial battle's theme: the game's own scenery and weapons, with the figures on trial for its bands. */
const TRIAL_THEME: Theme = {
  ...LOOTING_HELL,
  id: "trial-battle",
  name: "Trial battle",
  warbandTypes: TRIAL_BANDS,
  equipment: [...LOOTING_HELL.equipment, ...TRIAL_WEAPONS],
  battlefield: {
    props: LOOTING_HELL.battlefield?.props ?? [],
    terrains: (LOOTING_HELL.battlefield?.terrains ?? []).filter((terrain) => TERRAINS.has(terrain.id)).map((terrain) => ({ ...terrain, mood: DAY })),
  },
};

/** What only the host can give the trial battle: its size, where the panels go, the dice, and what follows it. */
export interface TrialHost {
  readonly fightersASide: number;
  readonly view: TacticalView;
  readonly random: RandomSource;
  readonly finish: () => void;
}

/** A battle on the hex board between two bands of the figures on trial, by the hex battle's own rules; nothing of it reaches a campaign. */
export function composeTrial({ fightersASide, view, random, finish }: TrialHost): ComposedTactics {
  return composeTactics({ roster: rosterOf(TRIAL_BANDS[0] as WarbandType, fightersASide), view, random, finish, theme: TRIAL_THEME, leaveLabel: "Fight again" });
}

/** The hex battle's looks, each drawing the figures on trial. */
export function trialLooks(sources: LookSources): readonly BoardLook[] {
  return boardLooks(sources).map((look) => ({ ...look, figureOf: ({ fighter }) => trialFigureOf(fighter.recruitId) }));
}

/** The band size asked for in the address (`?fighters=12`), if it is one on offer; else the smallest. */
export function bandSizeFrom(search: string): number {
  const asked = Number(new URLSearchParams(search).get("fighters"));
  return TRIAL_BAND_SIZES.find((size) => size === asked) ?? TRIAL_BAND_SIZES[0];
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
