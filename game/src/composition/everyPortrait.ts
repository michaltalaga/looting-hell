import type { FighterKind } from "../domain/model/fighterKind";
import type { Theme } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { FighterFigure } from "../presentation/battle/fighterFigure";
import { injured } from "../presentation/battle/injuredFigure";
import { portraitName } from "../presentation/battle/portraitName";
import type { PortraitTaker } from "../presentation/camp/keptPictures";
import { STAND_IN_FIGURE } from "../themes/trialBattle/dressedModels";
import type { DrawnLook } from "./gameLooks";
import { GAME_LOOKS } from "./gameLooks";
import { TRIAL_FIGURES } from "./trialFigures";

/** A portrait a battle's list of fighters may show: what it is made from, the look it is drawn in, and how to have it taken. */
export interface Portrait {
  readonly name: string;
  /** The addresses of the models it shows. */
  readonly models: readonly string[];
  /** What else it depends on, in words of its own: which of the model's meshes are seen, and how they are drawn. */
  readonly posed: string;
  readonly look: DrawnLook;
  readonly take: (taker: PortraitTaker) => Promise<string | null>;
}

/** Every portrait that a battle may need, each once and in every look the game has: the fighter types of the player's bands, whole and with each injury that shows on a face, and the theme's foes, who have no such injuries. `others` are bands the player leads beside the theme's own. */
export function everyPortrait({ warbandTypes, foes }: Pick<Theme, "warbandTypes" | "foes">, others: readonly WarbandType[] = []): readonly Portrait[] {
  const figuresOf = (kinds: readonly Pick<FighterKind, "figure">[]) => kinds.flatMap(({ figure }) => figure ?? []);
  const ids = new Set([...figuresOf([...warbandTypes, ...others].flatMap(({ recruits }) => recruits)), STAND_IN_FIGURE]);
  const foesAlone = new Set(figuresOf(foes).filter((id) => !ids.has(id)));
  const portraits = GAME_LOOKS.flatMap((look) => {
    const figureOf = TRIAL_FIGURES[look.figures];
    const faces = [...[...ids].flatMap((id) => facesOf(figureOf(id))), ...[...foesAlone].flatMap((id) => figureOf(id) ?? [])];
    return faces.map((figure) => portraitOf(figure, look));
  });
  // Looks that share a figure share its portrait, as the first of them draws it.
  return [...new Map(portraits.toReversed().map((portrait) => [portrait.name, portrait])).values()].toReversed();
}

/** A figure whole, and with each lasting injury alone that shows on its face. */
function facesOf(figure: FighterFigure | null): readonly FighterFigure[] {
  if (!figure) return [];
  const versions = [figure, ...Object.keys(figure.marks ?? {}).map((injury) => injured(figure, [injury]))];
  return [...new Map(versions.toReversed().map((version) => [portraitName(version), version])).values()].toReversed();
}

function portraitOf(figure: FighterFigure, look: DrawnLook): Portrait {
  const { body, show, lostEyes = [] } = figure;
  const squares = look.manner === "3d" ? null : look.squares;
  return { name: portraitName(figure), models: [body], posed: JSON.stringify([show, lostEyes, look.manner, squares]), look, take: (taker) => taker.portrait(figure) };
}
