import { NORMAL, normalOf } from "../kitStep.ts";
import type { PieceStep, Place } from "../kitStep.ts";
import { colourOf, drawn, pixelAt } from "../picture.ts";
import type { Picture, Rgba } from "../picture.ts";
import { isLaidRound } from "../uiComponents.ts";

/** How wide the edge is, in pixels, and how far beyond it the lit one glows. */
const EDGE = 4;
const GLOW = 7;
/** The room the edge and most of its glow need round the piece. */
export const EDGE_ROOM = 6;
/** The glow right at the edge, 0 to 1, and how fast it fades: the pixels in which it falls to about a third. */
const GLOWS = 0.55;
const FADES = 2.2;
/** A pixel at least this solid, of 255, is the piece's. */
const SOLID = 120;

/** Nearly black, which sets a pale piece off from a pale ground, and gold, as everything lights up in that is pointed at, unless its component names another colour. */
const DARK: Rgba = [12, 8, 6, 255];
const GOLD: Rgba = [255, 206, 96, 255];
const EMBER: Rgba = [255, 170, 50, 255];

/** Gives the piece a dark edge, and for its look over what can be clicked one that glows, in a picture no larger than that: the less room round a cursor, the nearer the window's edge a browser still shows it. */
export const EDGE_STEP: PieceStep = {
  id: "edge",
  async run(work) {
    const piece = withRoom(normalOf(work));
    const away = distances(piece);
    const { component } = work;
    const [lit, glow] = component.dye ? [colourOf(component.dye), colourOf(component.dye)] : [GOLD, EMBER];
    const looks = component.states.includes("hover") ? [["hover", edged(piece, away, lit, glow)] as const] : [];
    return { ...work, pictures: new Map([[NORMAL, edged(piece, away, DARK, null)], ...looks]), tip: isLaidRound(component) ? middleOf(piece) : tipOf(piece) };
  },
};

function withRoom(piece: Picture): Picture {
  return drawn(piece.width + 2 * EDGE_ROOM, piece.height + 2 * EDGE_ROOM, (x, y) => {
    const [px, py] = [x - EDGE_ROOM, y - EDGE_ROOM];
    return px >= 0 && py >= 0 && px < piece.width && py < piece.height ? pixelAt(piece, px, py) : [0, 0, 0, 0];
  });
}

/** How far each pixel is from the piece, row by row, 0 in it; what is further than its glow reaches counts as endlessly far. */
function distances(piece: Picture): readonly number[] {
  const isSolid = (x: number, y: number) => x >= 0 && y >= 0 && x < piece.width && y < piece.height && pixelAt(piece, x, y)[3] >= SOLID;
  const reach = EDGE + GLOW;
  const around = Array.from({ length: (2 * reach + 1) ** 2 }, (_, index) => ({ x: (index % (2 * reach + 1)) - reach, y: Math.floor(index / (2 * reach + 1)) - reach }))
    .map((offset) => ({ ...offset, far: Math.hypot(offset.x, offset.y) }))
    .filter(({ far }) => far <= reach)
    .sort((a, b) => a.far - b.far);
  return Array.from({ length: piece.width * piece.height }, (_, index) => {
    const [x, y] = [index % piece.width, Math.floor(index / piece.width)];
    return around.find((offset) => isSolid(x + offset.x, y + offset.y))?.far ?? Infinity;
  });
}

function edged(piece: Picture, away: readonly number[], edge: Rgba, glow: Rgba | null): Picture {
  return drawn(piece.width, piece.height, (x, y) => {
    const far = away[y * piece.width + x] ?? Infinity;
    const glowing = glow && far > 0 ? GLOWS * Math.exp(-Math.max(0, far - EDGE) / FADES) : 0;
    const rim = Math.min(1, Math.max(0, EDGE + 0.5 - far));
    return over(pixelAt(piece, x, y), over(faded(edge, rim), faded(glow ?? edge, glowing)));
  });
}

const faded = ([r, g, b]: Rgba, solid: number): Rgba => [r, g, b, 255 * solid];

/** One colour laid over another, each as solid as it is. */
function over(top: Rgba, under: Rgba): Rgba {
  const [above, below] = [top[3] / 255, (under[3] / 255) * (1 - top[3] / 255)];
  const solid = above + below;
  if (solid === 0) return [0, 0, 0, 0];
  const channel = (index: 0 | 1 | 2) => (top[index] * above + under[index] * below) / solid;
  return [channel(0), channel(1), channel(2), solid * 255];
}

const middleOf = ({ width, height }: Picture): Place => ({ x: Math.floor(width / 2), y: Math.floor(height / 2) });

/** Where an arrow, a hand or a sword points: its solid pixel nearest the upper left corner. */
function tipOf(piece: Picture): Place {
  let tip: Place = { x: 0, y: 0 };
  let nearest = Infinity;
  for (let y = 0; y < piece.height; y += 1) {
    for (let x = 0; x < piece.width; x += 1) {
      if (x + y >= nearest || pixelAt(piece, x, y)[3] < SOLID) continue;
      nearest = x + y;
      tip = { x, y };
    }
  }
  return tip;
}
