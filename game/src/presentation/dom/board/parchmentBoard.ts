import type { BoardScreenModel, MissionCardModel, MissionOfferModel } from "../../../application/view/viewModel";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { goldIcon } from "../goldIcon";
import type { LaidBoard, MissionBoardView, MissionPictures, SheetStrip } from "./missionBoardView";
import { SheetFlight } from "./sheetFlight";
import { hangOf } from "./sheetHang";
import { paintSheets } from "./sheetPainter";
import type { MakeCanvas } from "./sheetPainter";
import "./parchmentBoard.css";

const PRIZE_ICON_SIZE = 20;
/** How long the sheets seen from across the camp wait for their font, in ms, before they are written in another. */
const FONT_PATIENCE_MS = 1500;

/** What the sheets are painted with, for a board standing in a scene. */
export interface PaintTools {
  readonly makeCanvas: MakeCanvas;
  readonly loadImage: (url: string) => Promise<HTMLImageElement>;
}

const PAGE_TOOLS: PaintTools = {
  makeCanvas(wide, high) {
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = high;
    return canvas;
  },
  async loadImage(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  },
};

/** A wooden board where someone nails up the missions: each a parchment with a woodcut, its prize and its guards, taken by clicking it. */
export class ParchmentBoard implements MissionBoardView {
  private readonly pictures: MissionPictures;
  private readonly tools: PaintTools;

  constructor(pictures: MissionPictures, tools: PaintTools = PAGE_TOOLS) {
    this.pictures = pictures;
    this.tools = tools;
  }

  board(model: BoardScreenModel, emit: Emit): LaidBoard {
    const offers = model.missions.map((mission, index) => this.offer(mission, index, emit));
    const sheets = el("div", { className: "quest-sheets" }, ...offers);
    const element = el(
      "main",
      { className: "quest-board", attrs: { "data-testid": "board-screen", "aria-label": model.heading, tabindex: "-1" } },
      el("h1", { className: "fell quest-board-name" }, model.heading),
      sheets,
      actionButton(model.back, emit, "button button-quiet quest-board-back"),
    );
    const flight = new SheetFlight(element, offers);
    return { element, sheets, follow: (nailed, way) => flight.follow(nailed, way), keepPlaces: () => flight.keepPlaces() };
  }

  async strip(missions: readonly MissionCardModel[]): Promise<SheetStrip | null> {
    const { makeCanvas, loadImage } = this.tools;
    const hangs = missions.map((_, index) => hangOf(index));
    const font = quill();
    const [papers, woodcuts] = await Promise.all([
      Promise.all(hangs.map(({ paper }) => loadImage(paper))),
      Promise.all(missions.map(({ missionId }) => {
        const picture = this.pictures.get(missionId);
        return picture ? loadImage(picture) : Promise.resolve(null);
      })),
      fontReady(font),
    ]);
    const picture = paintSheets(missions, (_, index) => ({ paper: papers[index] as HTMLImageElement, woodcut: woodcuts[index] ?? null, font }), makeCanvas);
    return picture && { picture, hangs };
  }

  notice(mission: MissionCardModel, bill: HTMLElement): HTMLElement {
    return this.sheet(mission, "quest-notice", el("p", { className: "quest-tale" }, mission.description), bill);
  }

  /** A mission on the board; its button covers the whole sheet, so a click anywhere takes it down, and has only a name to be read out: nothing is written on it. */
  private offer(mission: MissionOfferModel, index: number, emit: Emit): HTMLElement {
    const take = actionButton({ ...mission.action, label: "" }, emit, "quest-take");
    take.setAttribute("aria-label", mission.action.label);
    const sheet = this.sheet(mission, "quest-offer", take);
    const { paper, tilt, drop } = hangOf(index);
    for (const [name, value] of [["--sheet", `url("${paper}")`], ["--tilt", `${tilt}deg`], ["--drop", String(drop)]] as const) sheet.style.setProperty(name, value);
    return sheet;
  }

  private sheet(mission: MissionCardModel, className: string, ...foot: HTMLElement[]): HTMLElement {
    const picture = this.pictures.get(mission.missionId);
    return el(
      "article",
      { className: `quest-sheet ${className}`, attrs: { "data-mission": mission.missionId, "aria-label": mission.name } },
      el("h2", {}, mission.name),
      picture && el("img", { className: "quest-picture", attrs: { src: picture, alt: "" } }),
      el("p", { className: "quest-prize" }, goldIcon(PRIZE_ICON_SIZE), el("span", {}, mission.reward.join(" · "))),
      el(
        "p",
        { className: "quest-guards" },
        `Guarded by ${mission.guards}`,
        mission.guardGroups && el("span", { className: "quest-guard-groups" }, mission.guardGroups.map((group) => `${group.count} × ${group.name}`).join(", ")),
        el("span", { className: "quest-intel" }, mission.intel.text),
      ),
      ...foot,
    );
  }
}

/** The font the sheets are written in, as the page's style sheet names it. */
function quill(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--quill").trim() || "serif";
}

/** Waits for the font, but not for long: a sheet across the camp can be read in any. */
async function fontReady(font: string): Promise<void> {
  const loaded = Promise.resolve(document.fonts?.load(`20px ${font}`)).catch(() => undefined);
  await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, FONT_PATIENCE_MS))]);
}
