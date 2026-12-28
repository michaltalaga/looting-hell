import { FIGURE_SETS } from "../../../../src/composition/figureSets.ts";
import { DRESSED_MODELS } from "../../../../src/themes/lootingHell/figures/dressedModels.ts";
import { idOf } from "../../../editor/json.ts";
import { figureInGame } from "../../gameFigures.ts";
import type { OtherModels } from "./otherModels.ts";

const NOTE = "As an AI last drew it: what was changed since shows once it is drawn again.";

/** Figures as an AI drew them on their models (`pipeline/drawn/`). */
export const DRAWN_MODELS: OtherModels = {
  set: "drawn",
  sceneOf: ({ own, figure: { label, moves = [] } }) => {
    const { [idOf(own)]: made } = DRESSED_MODELS.drawn;
    const drawn = made && FIGURE_SETS.drawn(idOf(own));
    return drawn ? () => ({ figures: [{ ...figureInGame(drawn), moves: moves.map((move) => ({ ...move, clip: move.id })), label }], notes: [NOTE] }) : null;
  },
};
