import type { Box } from "../../../space/spot";
import { shareOf } from "../../../../domain/shares";
import type { Rgb } from "../../../picture";
import { rgbOf } from "../../../picture";
import type { Spillage } from "../../../battle/fighterFigure";
import type { Blow } from "../../../battle/blows/blowDrawings";
import type { BlowPicture } from "./blowPicture";
import { SPLASH_REACH, splashOutline, trickleOutline } from "./bloodShapes";
import { EDGE, writeEdged } from "./edgedWords";
import { flyingDrops } from "./flyingDrops";
import { slowingDown, springing } from "./motion";

/** The number, over the splash's middle. */
const NUMBER = { colour: "#f0e2c4", size: 66, edge: 8 } as const;
/** How large a splash is for no wounds and how much larger for each, up to so many; and how many times as large where the blow is to stand out. */
const SIZE = { least: 0.85, perWound: 0.035, mostWounds: 15, hard: 1.28 } as const;
/** How far a splash of size 1 reaches, and where its middle is from where the blow landed: this far, and as much more as its size. */
const REACH = 44;
const AWAY = { always: 22, perSize: 40 } as const;
const UP = { always: 20, perSize: 44 } as const;
/** Splashes that look good, thrown up and away from the striker, taken in turn, and the fresh blood in the middle of each. */
const OUTLINES = [19, 38, 14].map((key) => splashOutline(key, { toward: -0.4, tongues: 9 }));
const FRESH = splashOutline(3, { toward: 0.4, tongues: 7 });
/** What a splash is painted in from below: how far each layer reaches beside it, and how it is moved off the one under it. */
const LAYERS = { clot: 1.08, blood: 0.96, fresh: 0.5, offAway: -2, offUp: 3, edge: 3 } as const;
/** What runs down from it: from where, beside its reach, how far, and how broad to either side. */
const TRICKLES = [{ x: -0.42, y: 0.5, length: 34, half: 4 }, { x: 0.08, y: 0.6, length: 52, half: 5 }, { x: 0.5, y: 0.42, length: 26, half: 3.6 }] as const;
const DROPS = { usual: 12, hard: 26 } as const;
/** When it is as large as it gets, when it has run down, when it begins to go and when it is gone, in seconds. */
const TIMES = { grown: 0.17, runs: 0.2, ranDown: 1.6, goes: 1.6, gone: 2.1 } as const;
/** How a hard blow shakes it: how far, how fast, and until when it dies down. */
const SHAKE = { by: 5, pace: 70, from: 0.05, until: 0.4 } as const;
/** How far it sinks as it goes. */
const SINKS = 10;
/** How far its number and most of it reach beside the splash's own reach, and how far the furthest of its drops lie. */
const READ_WITHIN = 1.15;
const ALL_WITHIN = 2.7;
/** Where drops fly about from where the blow landed, for one that went to the right. */
const DROPS_FLY = { back: 60, away: 230, up: 150, down: 250 } as const;

/** The shades of what is spilled, beside its colour: dried, as it is, and fresh. What is dry, as bone, is pale: it is darkened, so that the number stands out from it. */
const SHADES = { wet: { clot: 0.45, blood: 0.87, fresh: 1.2 }, dry: { clot: 0.4, blood: 0.75, fresh: 0.95 } } as const;

/** Outlines made ready to be drawn, kept from one picture to the next. */
const PATHS = new Map<string, Path2D>();

/** What a wound shows: a splash of blood, or of whatever else is in whoever was hit, with the number of wounds in it. */
export const bloodSplash: BlowPicture = {
  lasts: TIMES.gone,
  within: (blow) => {
    const { left, top, right, bottom } = boxOf(blow, ALL_WITHIN);
    const { back, away, up, down } = DROPS_FLY;
    const [toLeft, toRight] = blow.way > 0 ? [back, away] : [away, back];
    return { left: Math.min(left, -toLeft), top: Math.min(top, -up), right: Math.max(right, toRight), bottom: Math.max(bottom, down) };
  },
  says: ({ wounds }) => `${wounds} ${wounds === 1 ? "wound" : "wounds"}`,
  letters: (blow) => NUMBER.size * placeOf(blow).size,
  reads: (blow) => boxOf(blow, READ_WITHIN),
  colours: ({ spills }) => [rgbOf(NUMBER.colour), rgbOf(EDGE), ...Object.values(shadesOf(spills))],
  seen: (seconds) => 1 - shareOf(seconds, TIMES.goes, TIMES.gone),
  draw(context: CanvasRenderingContext2D, blow: Blow, seconds: number, font: string) {
    const { x, y, size } = placeOf(blow);
    const shades = shadesOf(blow.spills);
    drawDrops(context, blow, seconds, Object.values(shades));
    const shakes = blow.isHard ? Math.sin(seconds * SHAKE.pace) * SHAKE.by * (1 - shareOf(seconds, SHAKE.from, SHAKE.until)) : 0;
    context.save();
    context.translate(x + shakes, y + SINKS * shareOf(seconds, TIMES.goes, TIMES.gone));
    const grown = Math.max(0.01, springing(shareOf(seconds, 0, TIMES.grown)));
    context.scale(grown, grown);
    context.save();
    context.scale(blow.way, 1);
    drawSplash(context, blow, seconds, shades);
    context.restore();
    writeEdged(context, String(blow.wounds), 0, 0, { font, size: NUMBER.size * size, colour: NUMBER.colour, edge: NUMBER.edge });
    context.restore();
  },
};

/** How large a blow's splash is, and where its middle is from where the blow landed. */
function placeOf({ wounds, isHard, way }: Blow): { readonly x: number; readonly y: number; readonly size: number; readonly reach: number } {
  const size = (SIZE.least + Math.min(wounds, SIZE.mostWounds) * SIZE.perWound) * (isHard ? SIZE.hard : 1);
  return { x: way * (AWAY.always + AWAY.perSize * size), y: -UP.always - UP.perSize * size, size, reach: REACH * size };
}

/** A box round the splash's middle, this many times its reach to each side. */
function boxOf(blow: Blow, share: number): Box {
  const { x, y, reach } = placeOf(blow);
  const half = reach * share;
  return { left: x - half, top: y - half, right: x + half, bottom: y + half };
}

function drawSplash(context: CanvasRenderingContext2D, blow: Blow, seconds: number, shades: ReturnType<typeof shadesOf>): void {
  const { size, reach } = placeOf(blow);
  const outline = OUTLINES[blow.index % OUTLINES.length] as string;
  const lay = (path: string, share: number, colour: Rgb, edge = 0) => {
    const scale = (reach * share) / SPLASH_REACH;
    context.save();
    context.scale(scale, scale);
    if (edge > 0) {
      context.strokeStyle = EDGE;
      context.lineWidth = edge / scale;
      context.stroke(pathOf(path));
    }
    context.fillStyle = painted(colour);
    context.fill(pathOf(path));
    context.restore();
  };
  lay(outline, LAYERS.clot, shades.clot, LAYERS.edge);
  context.save();
  context.translate(LAYERS.offAway, -LAYERS.offUp);
  lay(outline, LAYERS.blood, shades.blood);
  lay(FRESH, LAYERS.fresh, shades.fresh);
  context.restore();
  if (blow.spills.wet) drawTrickles(context, size, slowingDown(shareOf(seconds, TIMES.runs, TIMES.ranDown)), shades.blood);
}

function drawTrickles(context: CanvasRenderingContext2D, size: number, ranDown: number, colour: Rgb): void {
  context.fillStyle = painted(colour);
  for (const { x, y, length, half } of TRICKLES) {
    context.save();
    context.translate(REACH * size * x, REACH * size * y);
    context.fill(new Path2D(trickleOutline(length * size * ranDown, half)));
    context.restore();
  }
}

function drawDrops(context: CanvasRenderingContext2D, { way, isHard }: Blow, seconds: number, colours: readonly Rgb[]): void {
  context.save();
  context.scale(way, 1);
  for (const { x, y, angle, long, thick, index } of flyingDrops(isHard ? DROPS.hard : DROPS.usual, seconds)) {
    context.fillStyle = painted(colours[index % colours.length] as Rgb);
    context.beginPath();
    context.ellipse(x, y, long, thick, angle, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function pathOf(outline: string): Path2D {
  const path = PATHS.get(outline) ?? new Path2D(outline);
  PATHS.set(outline, path);
  return path;
}

function shadesOf({ colour, wet }: Spillage): Readonly<Record<"clot" | "blood" | "fresh", Rgb>> {
  const [red, green, blue] = rgbOf(colour);
  const shade = (share: number): Rgb => [channel(red * share), channel(green * share), channel(blue * share)];
  const { clot, blood, fresh } = SHADES[wet ? "wet" : "dry"];
  return { clot: shade(clot), blood: shade(blood), fresh: shade(fresh) };
}

const channel = (value: number): number => Math.min(255, Math.round(value));
const painted = (colour: Rgb): string => `rgb(${colour.join(" ")})`;
