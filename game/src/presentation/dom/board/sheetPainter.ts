import type { MissionCardModel } from "../../../application/view/viewModel";
import { goldAmount } from "../goldText";
import { SHEET_RATIO } from "./missionBoardView";
import type { PaintTools } from "./sheetDrawing";

type MakeCanvas = PaintTools["makeCanvas"];

/** How far down a line's letters stand, as a share of their size. */
const LETTER_FOOT = 0.8;
/** How much of the sign of gold is below what the letters stand on, so that both are at one height to the eye. */
const SIGN_SINKS = 0.15;
const NAIL = { iron: "#241c17", shine: "#a79a8c" } as const;

/** A kind of line on a sheet: how far in from the sheet's sides it keeps, how large its letters are, how far apart its lines, their weight and colour. */
interface Line {
  readonly margin: number;
  readonly size: number;
  readonly step: number;
  readonly weight: string;
  readonly colour: string;
}

/** How a sheet is laid out and written: its name at the top, its prize at the foot, and its print in all the room between. In units of its own, `wide` of them to a sheet. */
export interface SheetStyle {
  readonly wide: number;
  /** How many points of the picture there are to a unit. */
  readonly pointsPerUnit: number;
  /** How far in from the sheet's sides the print keeps, from its top and its foot the words, and how far apart its parts are. */
  readonly margin: number;
  readonly top: number;
  readonly foot: number;
  readonly gap: number;
  readonly nail: { readonly down: number; readonly size: number };
  readonly name: Line;
  readonly prize: Line;
  /** The sign of gold before a sum: where its picture is, already in the sheets' look, how high it is, and how far from the sum. */
  readonly sign: { readonly picture: string; readonly high: number; readonly gap: number };
  readonly fonts: { readonly name: string; readonly prize: string };
  /** Changes a picture drawn at its size on the sheet into what is put there; a print then has nothing where its paper was. */
  readonly finish?: (picture: CanvasImageSource, kind: PictureKind, place: Size) => CanvasImageSource;
}

/** What a picture on a sheet is: its parchment or its print. */
export type PictureKind = "paper" | "print";

interface Size {
  readonly wide: number;
  readonly high: number;
}

/** What a sheet is painted from: its parchment, its print when it has one, and the sign of gold. */
export interface SheetArt {
  readonly paper: HTMLImageElement;
  readonly print: HTMLImageElement | null;
  readonly sign: HTMLImageElement;
}

/** One row of words, with the sign of gold before it where a sum begins. */
interface Row {
  readonly words: string;
  readonly hasSign: boolean;
}

/** Paints the sheets side by side as they look on the page, to be seen from further off: the parchment, the mission's name, its print and its prize. */
export function paintSheets(missions: readonly MissionCardModel[], artOf: (mission: MissionCardModel, index: number) => SheetArt, style: SheetStyle, makeCanvas: MakeCanvas): HTMLCanvasElement | null {
  const sheet = { wide: style.wide, high: Math.round(style.wide * SHEET_RATIO) };
  const canvas = makeCanvas(Math.round(sheet.wide * style.pointsPerUnit) * missions.length, Math.round(sheet.high * style.pointsPerUnit));
  const context = canvas.getContext("2d");
  if (!context) return null;
  missions.forEach((mission, index) => {
    context.save();
    context.translate((canvas.width / missions.length) * index, 0);
    context.scale(style.pointsPerUnit, style.pointsPerUnit);
    paintSheet(context, mission, artOf(mission, index), sheet, style);
    context.restore();
  });
  return canvas;
}

function paintSheet(context: CanvasRenderingContext2D, mission: MissionCardModel, { paper, print, sign }: SheetArt, sheet: Size, style: SheetStyle): void {
  const { margin, top, foot, gap, fonts, finish } = style;
  const middle = sheet.wide / 2;
  context.drawImage(finish?.(paper, "paper", sheet) ?? paper, 0, 0, sheet.wide, sheet.high);
  const signSize = whole(sign, { wide: Number.POSITIVE_INFINITY, high: style.sign.high });
  const signRoom = (hasSign: boolean) => (hasSign ? signSize.wide + style.sign.gap : 0);
  const rowsOf = (words: string, line: Line, font: string, isSum = false): readonly Row[] => {
    context.font = `${line.weight} ${line.size}px ${font}`;
    return wrapped(words, sheet.wide - 2 * line.margin - signRoom(isSum), (part) => context.measureText(part).width).map((row, index) => ({ words: row, hasSign: isSum && index === 0 }));
  };
  const write = (rows: readonly Row[], line: Line, from: number) => {
    context.fillStyle = line.colour;
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    rows.forEach(({ words, hasSign }, index) => {
      const left = Math.round(middle - (signRoom(hasSign) + context.measureText(words).width) / 2);
      const foot = Math.round(from + line.size * LETTER_FOOT) + index * line.step;
      if (hasSign) context.drawImage(sign, left, foot - signSize.high + Math.round(signSize.high * SIGN_SINKS), signSize.wide, signSize.high);
      context.fillText(words, left + signRoom(hasSign), foot);
    });
  };
  const prize = mission.reward.flatMap((words) => {
    const amount = goldAmount(words);
    return rowsOf(amount ?? words, style.prize, fonts.prize, amount !== null);
  });
  const prizeFrom = sheet.high - foot - prize.length * style.prize.step;
  write(prize, style.prize, prizeFrom);
  const name = rowsOf(mission.name, style.name, fonts.name);
  write(name, style.name, top);
  if (print) {
    const from = top + name.length * style.name.step + gap;
    const room = { wide: sheet.wide - 2 * margin, high: prizeFrom - gap - from };
    const size = whole(print, room);
    // The print's own paper lets the sheet through.
    context.globalCompositeOperation = finish ? "source-over" : "multiply";
    context.drawImage(finish?.(print, "print", size) ?? print, Math.round(middle - size.wide / 2), Math.round(from + (room.high - size.high) / 2), size.wide, size.high);
    context.globalCompositeOperation = "source-over";
  }
  drive(context, middle, style.nail);
}

/** The nail that holds a sheet, too small from afar to be seen for the square it is. */
function drive(context: CanvasRenderingContext2D, middle: number, { down, size }: SheetStyle["nail"]): void {
  const [left, top] = [Math.round(middle - size / 2), Math.round(down - size / 2)];
  context.fillStyle = NAIL.iron;
  context.fillRect(left, top, size, size);
  context.fillStyle = NAIL.shine;
  context.fillRect(left, top, Math.ceil(size / 3), Math.ceil(size / 3));
}

/** The size a picture has when it fills the room as far as it can with all of it in sight. */
function whole({ naturalWidth, naturalHeight }: HTMLImageElement, room: Size): Size {
  const scale = Math.min(room.wide / Math.max(naturalWidth, 1), room.high / Math.max(naturalHeight, 1));
  return { wide: Math.max(1, Math.round(naturalWidth * scale)), high: Math.max(1, Math.round(naturalHeight * scale)) };
}

/** A line of words broken into rows no wider than the room there is, as few as that takes, and those as even as can be (as `text-wrap: balance` has them on the page). */
export function wrapped(words: string, room: number, widthOf: (words: string) => number): readonly string[] {
  const widest = (rows: readonly string[]) => Math.max(...rows.map(widthOf));
  let rows = filled(words, room, widthOf);
  for (;;) {
    const narrower = filled(words, widest(rows) - 0.5, widthOf);
    if (narrower.length > rows.length || widest(narrower) >= widest(rows)) return rows;
    rows = narrower;
  }
}

/** Words set row after row, each row as full as it gets. */
function filled(words: string, room: number, widthOf: (words: string) => number): readonly string[] {
  return words.split(" ").reduce<string[]>((rows, word) => {
    const last = rows.at(-1);
    if (last !== undefined && widthOf(`${last} ${word}`) <= room) return [...rows.slice(0, -1), `${last} ${word}`];
    return [...rows, word];
  }, []);
}
