import type { MissionCardModel } from "../../../application/view/viewModel";
import { SHEET_RATIO } from "./missionBoardView";

/** One sheet's size in the picture, and the size its layout is given in below: that of a sheet on the page (`parchmentBoard.css`). */
const POINTS = { wide: 320, high: 320 * SHEET_RATIO } as const;
const SHEET = { wide: 268, high: 268 * SHEET_RATIO } as const;
/** The layout of a sheet, in the page's pixels, as its style sheet has it. */
const MARGIN = 30;
const TOP = 42;
const GAP = 9;
const CUT = { wide: 208, high: 143, faded: 0.72 } as const;
const NAIL = { down: 20, radius: 8 } as const;
const INK = { black: "#2a1a10", faded: "#5b4330", red: "#7c1d10" } as const;
/** Kinds of line on a sheet: how large its letters are, how far apart its lines, their weight and colour. */
const LINES = {
  name: { size: 25, step: 26, weight: "400", colour: INK.black, display: true },
  prize: { size: 18, step: 22, weight: "700", colour: INK.red, display: false },
  guards: { size: 16, step: 20, weight: "400", colour: INK.black, display: false },
} as const;
type Line = (typeof LINES)[keyof typeof LINES];

/** What a sheet is painted from: its parchment, its woodcut when it has one, and the fonts of the page. */
export interface SheetArt {
  readonly paper: CanvasImageSource;
  readonly woodcut: HTMLImageElement | null;
  readonly fonts: { readonly display: string; readonly text: string };
}

/** Makes a canvas so many points wide and high; its context is null in a browser that draws none. */
export type MakeCanvas = (wide: number, high: number) => HTMLCanvasElement;

/** Paints the sheets side by side as they look on the page, to be seen from further off: the parchment, the mission's name, its woodcut, its prize and its guards. */
export function paintSheets(missions: readonly MissionCardModel[], artOf: (mission: MissionCardModel, index: number) => SheetArt, makeCanvas: MakeCanvas): HTMLCanvasElement | null {
  const canvas = makeCanvas(POINTS.wide * missions.length, POINTS.high);
  const context = canvas.getContext("2d");
  if (!context) return null;
  missions.forEach((mission, index) => {
    context.save();
    context.translate(POINTS.wide * index, 0);
    context.scale(POINTS.wide / SHEET.wide, POINTS.high / SHEET.high);
    paintSheet(context, mission, artOf(mission, index), makeCanvas);
    context.restore();
  });
  return canvas;
}

function paintSheet(context: CanvasRenderingContext2D, mission: MissionCardModel, { paper, woodcut, fonts }: SheetArt, makeCanvas: MakeCanvas): void {
  context.drawImage(paper, 0, 0, SHEET.wide, SHEET.high);
  const write = (words: string, line: Line, top: number) => {
    context.font = `${line.weight} ${line.size}px ${line.display ? fonts.display : fonts.text}`;
    context.fillStyle = line.colour;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    const rows = wrapped(words, SHEET.wide - 2 * MARGIN, (part) => context.measureText(part).width);
    rows.forEach((row, index) => context.fillText(row, SHEET.wide / 2, top + line.size * 0.8 + index * line.step));
    return top + rows.length * line.step + GAP;
  };
  let down = write(mission.name, LINES.name, TOP);
  if (woodcut) {
    print(context, fadedCut(woodcut, makeCanvas), (SHEET.wide - CUT.wide) / 2, down);
    down += CUT.high + GAP;
  }
  down = write(mission.reward.join(" · "), LINES.prize, down);
  write(`Guarded by ${mission.guards}`, LINES.guards, down);
  nail(context);
}

/** A line of words broken into rows no wider than the room there is. */
export function wrapped(words: string, room: number, widthOf: (words: string) => number): readonly string[] {
  return words.split(" ").reduce<string[]>((rows, word) => {
    const last = rows.at(-1);
    if (last !== undefined && widthOf(`${last} ${word}`) <= room) return [...rows.slice(0, -1), `${last} ${word}`];
    return [...rows, word];
  }, []);
}

/** The woodcut filling its place, its edges faded out. */
function fadedCut(woodcut: HTMLImageElement, makeCanvas: MakeCanvas): HTMLCanvasElement {
  const canvas = makeCanvas(CUT.wide, CUT.high);
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const scale = Math.max(CUT.wide / woodcut.naturalWidth, CUT.high / woodcut.naturalHeight);
  const [wide, high] = [woodcut.naturalWidth * scale, woodcut.naturalHeight * scale];
  context.drawImage(woodcut, (CUT.wide - wide) / 2, (CUT.high - high) / 2, wide, high);
  context.globalCompositeOperation = "destination-in";
  context.translate(CUT.wide / 2, CUT.high / 2);
  context.scale(CUT.wide * CUT.faded, CUT.high * CUT.faded);
  const fade = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(CUT.faded, "#000");
  fade.addColorStop(1, "rgb(0 0 0 / 0)");
  context.fillStyle = fade;
  context.fillRect(-1, -1, 2, 2);
  return canvas;
}

/** Ink on the parchment: the print's own paper lets it through. */
function print(context: CanvasRenderingContext2D, cut: HTMLCanvasElement, x: number, y: number): void {
  context.globalCompositeOperation = "multiply";
  context.drawImage(cut, x, y);
  context.globalCompositeOperation = "source-over";
}

function nail(context: CanvasRenderingContext2D): void {
  const { down, radius } = NAIL;
  const shine = context.createRadialGradient(SHEET.wide / 2 - radius * 0.3, down - radius * 0.4, 0, SHEET.wide / 2, down, radius);
  shine.addColorStop(0, "#a79a8c");
  shine.addColorStop(0.4, "#4d443c");
  shine.addColorStop(1, "#17120e");
  context.fillStyle = shine;
  context.beginPath();
  context.arc(SHEET.wide / 2, down, radius, 0, 2 * Math.PI);
  context.fill();
}
