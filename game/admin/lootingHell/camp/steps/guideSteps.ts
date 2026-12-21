import type { CampLayout } from "../../../../src/presentation/camp/campPlan.ts";
import { drawn } from "../../uiKit/picture.ts";
import type { Picture, Rgba } from "../../uiKit/picture.ts";
import type { CampStep } from "../campStep.ts";

/**
 * The ground's picture: wide as a screen, each side a multiple of 32 as the picture model needs, and
 * about a million pixels, as the model paints at its usual speed (1792 by 1024 took about four times as long).
 */
export const GROUND_SIZE = { width: 1344, height: 768 } as const;
/** A standing piece's picture (a building, the fire, a thing of clutter), square. */
export const PIECE_SIZE = { width: 1024, height: 1024 } as const;
/** How thick the sketch's lines are, in pixels. */
const LINE = 5;
const WHITE: Rgba = [255, 255, 255, 255];
const BLACK: Rgba = [0, 0, 0, 255];

/**
 * The ground's layout as a black line sketch on white, which the picture model paints over: only the
 * horizon. Nothing that stands on the ground is drawn (the fire, buildings, clutter): the game places
 * each as it lays the camp out, so one painting serves whatever stands on it.
 */
export function groundGuide(layout: CampLayout, size: { readonly width: number; readonly height: number } = GROUND_SIZE): Picture {
  const horizon = layout.horizon * size.height;
  return drawn(size.width, size.height, (_x, y) => (Math.abs(y - horizon) < LINE / 2 ? BLACK : WHITE));
}

/**
 * A standing piece's guide: a plain white square. A plot drawn on it came back painted as a patch of ground, and a
 * piece is painted with none, to stand on any camp's ground.
 */
export function pieceGuide(size: { readonly width: number; readonly height: number } = PIECE_SIZE): Picture {
  return drawn(size.width, size.height, () => WHITE);
}

/** Starts a piece from its guide: the ground's layout, or a standing piece's plain white. */
export const GUIDE_STEP: CampStep = {
  id: "guide",
  run: (work) => Promise.resolve({ ...work, picture: work.piece.kind === "ground" ? groundGuide(work.piece.layout) : pieceGuide() }),
};
