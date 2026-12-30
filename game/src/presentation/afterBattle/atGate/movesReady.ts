import type { CampBand } from "../../camp/people/campBand";
import type { Fought, Haul } from "../afterBattleView";
import { MOVES } from "../troupe/acts";
import type { Loads } from "../troupe/loads";
import type { FiguresSeen } from "./figuresSeen";
import { CLIENT, CUSTOMS } from "./figuresSeen";

/** Has everybody ready to do all they may have to do, so that nobody stands waiting for a move. */
export function movesReady(band: Pick<CampBand, "makeReady">, figures: FiguresSeen, fought: readonly Fought[], { client, customs }: Haul, { brings, of }: Loads): void {
  const ready = (id: string, ...moves: readonly (readonly string[])[]) => {
    const figure = figures.of(id);
    if (figure) { for (const clip of moves.flat()) band.makeReady(figure, { clip, holds: true, loaded: true, raised: 0 }); }
  };
  for (const { id, fell } of fought) {
    const isLaden = id === brings || (of.get(id)?.inArms ?? null) !== null;
    ready(id, MOVES.onFeet, fell ? MOVES.fallen : [], isLaden ? MOVES.laden : [], customs ? MOVES.declaring : [], customs && isLaden ? MOVES.declaringLaden : []);
  }
  if (client) ready(CLIENT, MOVES.client);
  if (customs) ready(CUSTOMS, MOVES.officer);
}
