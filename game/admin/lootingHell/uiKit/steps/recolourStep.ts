import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { averageColour, colourOf, colourOfLab, contrast, hexOf, labOf, mapped } from "../picture.ts";
import type { Lab, Picture, Rgba } from "../picture.ts";

/** A palette needs at least two colours to have something to write on and something to write with. */
const MIN_COLOURS = 2;

/**
 * Recolours the piece to the theme's palette: each pixel takes the hue of the palette colour nearest
 * to it and keeps its own lightness, so the drawing's grain, light and shade stay and every colour is
 * one of the theme's. Then picks the palette colour that reads best on the piece's middle, for its text.
 */
export const RECOLOUR_STEP: PieceStep = {
  id: "recolour",
  async run(work) {
    const palette = paletteOf(work.style.palette);
    const recoloured = recolouredTo(normalOf(work), palette);
    return { ...withNormal(work, recoloured), ink: hexOf(inkOn(recoloured, work.component.border, palette)) };
  },
};

/** The palette's colours, refusing one too small to recolour to. */
export function paletteOf(palette: readonly string[]): readonly Rgba[] {
  if (palette.length < MIN_COLOURS) throw new Error("Give the warband concept art with at least two colours first");
  return palette.map(colourOf);
}

/** Each pixel in the hue of the palette colour nearest to it (in L*a*b*), at its own lightness; alpha kept. */
export function recolouredTo(picture: Picture, palette: readonly Rgba[]): Picture {
  const labs = palette.map(labOf);
  const nearest = new Map<number, Lab>();
  return mapped(picture, (colour) => {
    const lab = labOf(colour);
    const key = (colour[0] << 16) | (colour[1] << 8) | colour[2];
    const target = nearest.get(key) ?? closest(labs, lab);
    nearest.set(key, target);
    const [r, g, b] = colourOfLab([lab[0], target[1], target[2]]);
    return [r, g, b, colour[3]];
  });
}

function closest(labs: readonly Lab[], lab: Lab): Lab {
  let best = lab;
  let bestDistance = Infinity;
  for (const candidate of labs) {
    const distance = (candidate[0] - lab[0]) ** 2 + (candidate[1] - lab[1]) ** 2 + (candidate[2] - lab[2]) ** 2;
    if (distance < bestDistance) [best, bestDistance] = [candidate, distance];
  }
  return best;
}

/** The palette colour that stands out most from the piece's middle, inside its border; from the whole piece when the middle is clear. */
function inkOn(picture: Picture, border: number, palette: readonly Rgba[]): Rgba {
  const inner = { x: border, y: border, width: picture.width - 2 * border, height: picture.height - 2 * border };
  const ground = averageColour(picture, inner) ?? averageColour(picture, { x: 0, y: 0, width: picture.width, height: picture.height });
  if (!ground) return palette[0];
  return [...palette].sort((a, b) => contrast(b, ground) - contrast(a, ground))[0];
}
