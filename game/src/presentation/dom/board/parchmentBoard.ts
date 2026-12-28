import type { BoardScreenModel, MissionCardModel, MissionNameModel, MissionOfferModel } from "../../../application/view/viewModel";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { withGold } from "../goldText";
import { ways } from "../ways";
import type { LaidBoard, MissionBoardView, MissionPictures, Point, SheetStrip } from "./missionBoardView";
import { OpenSheet } from "./openSheet";
import type { SheetDrawing } from "./sheetDrawing";
import { SheetFlight } from "./sheetFlight";
import "./parchmentBoard.css";

/** What a fight that was for no mission is called. */
const NO_MISSION: MissionNameModel = { missionId: "", name: "The fight is over" };

/**
 * A wooden board where someone nails up the missions: each a parchment that says no more than its name, its print and
 * its prize. A click has another slide out from under it, with all that is known of the mission and the way on.
 */
export class ParchmentBoard implements MissionBoardView {
  private readonly pictures: MissionPictures;
  private readonly drawing: () => SheetDrawing;

  /** `drawing`: how the sheets are drawn now; asked each time they are. */
  constructor(pictures: MissionPictures, drawing: () => SheetDrawing) {
    this.pictures = pictures;
    this.drawing = drawing;
  }

  board(model: BoardScreenModel, emit: Emit): LaidBoard {
    const open = new OpenSheet();
    const drawing = this.drawing();
    const places = model.missions.map((mission, index) => this.place(mission, { index, slidesLeft: index >= model.missions.length / 2 }, drawing, open, emit));
    const sheets = el("div", { className: "quest-sheets" }, ...places.map(({ element }) => element));
    sheets.style.setProperty("--sheets", String(places.length));
    const element = el(
      "main",
      { className: "quest-board", attrs: { "data-testid": "board-screen", "aria-label": model.heading, tabindex: "-1" } },
      el("h1", { className: "heading quest-board-name" }, model.heading),
      sheets,
      ways({ left: [actionButton(model.back, emit, "other")], right: [] }),
    );
    let beside: (at: Point) => void = () => undefined;
    open.closeFrom(element, (at) => beside(at));
    const flight = new SheetFlight(element, places.map(({ sheet }) => sheet));
    return {
      element,
      sheets,
      follow: (nailed, way) => flight.follow(nailed, way),
      onBeside: (told) => {
        beside = told;
      },
      keepPlaces: () => {
        open.close();
        flight.keepPlaces();
      },
    };
  }

  strip(missions: readonly MissionCardModel[]): Promise<SheetStrip | null> {
    return this.drawing().strip(missions, this.pictures);
  }

  notice(mission: MissionCardModel, bill: HTMLElement): HTMLElement {
    return this.beside(mission, prize(mission), el("p", { className: "quest-tale" }, mission.description), client(mission), guards(mission), bill);
  }

  outcome(mission: MissionNameModel | null, told: HTMLElement): HTMLElement {
    return this.beside(mission ?? NO_MISSION, told);
  }

  /** A sheet of its own, held up beside the band. */
  private beside(mission: MissionNameModel, ...told: readonly (HTMLElement | null)[]): HTMLElement {
    const drawing = this.drawing();
    const sheet = this.sheet(mission, "quest-notice", drawing, ...told);
    drawing.layPaper(sheet, drawing.hang(0).paper);
    return sheet;
  }

  /** A mission's place on the board: its sheet, and what is known of it, under the sheet until that is clicked anywhere. Nothing written there says so: its button has only a name to be read out. */
  private place(mission: MissionOfferModel, { index, slidesLeft }: { readonly index: number; readonly slidesLeft: boolean }, drawing: SheetDrawing, open: OpenSheet, emit: Emit): { readonly element: HTMLElement; readonly sheet: HTMLElement } {
    const button = el("button", { className: "quest-open", attrs: { type: "button", "aria-label": mission.name, "data-focus": `mission ${mission.missionId}` } });
    const sheet = this.sheet(mission, "quest-offer", drawing, prize(mission), button);
    const hang = drawing.hang(index);
    sheet.style.setProperty("--tilt", `${hang.tilt}deg`);
    drawing.layPaper(sheet, hang.paper);
    const details = this.details(mission, drawing, emit);
    drawing.layPaper(details, drawing.hang(index + 1).paper);
    const element = el("div", { className: `quest-place${slidesLeft ? " slides-left" : ""}` }, sheet, details);
    element.style.setProperty("--drop", String(hang.drop));
    open.add({ place: element, button, details });
    return { element, sheet };
  }

  /** What is known of a mission, and the button that takes it on to who goes. */
  private details(mission: MissionOfferModel, drawing: SheetDrawing, emit: Emit): HTMLElement {
    const { action } = mission;
    return el(
      "section",
      { className: `quest-sheet quest-details ${drawing.className}`, attrs: { "aria-label": mission.name } },
      el("p", { className: "quest-tale" }, mission.description),
      client(mission),
      guards(mission),
      !action.enabled && action.reason && el("p", { className: "quest-refusal" }, action.reason),
      actionButton(action, emit, "onward"),
    );
  }

  private sheet(mission: MissionNameModel, className: string, drawing: SheetDrawing, ...told: readonly (HTMLElement | null)[]): HTMLElement {
    const picture = this.pictures.get(mission.missionId);
    const print = picture && drawing.print(picture);
    if (print) print.classList.add("quest-picture");
    return el(
      "article",
      { className: `quest-sheet ${className} ${drawing.className}`, attrs: { "data-mission": mission.missionId, "aria-label": mission.name } },
      el("h2", {}, mission.name),
      print,
      ...told,
    );
  }
}

const prize = ({ reward }: MissionCardModel): HTMLElement => el("p", { className: "quest-prize" }, ...reward.map((each) => el("span", {}, ...withGold(each))));

/** Who has a mission done, and what they pay for; nothing where nobody asked for it. */
const client = ({ client: terms }: MissionCardModel): HTMLElement | null => (terms === null ? null : el("p", { className: "quest-client" }, terms));

/** Who guards a mission, as much as is known. */
function guards(mission: MissionCardModel): HTMLElement {
  return el(
    "p",
    { className: "quest-guards" },
    `Guarded by ${mission.guards}`,
    mission.guardGroups && el("span", { className: "quest-guard-groups" }, mission.guardGroups.map((group) => `${group.count} × ${group.name}`).join(", ")),
    el("span", { className: "quest-intel" }, mission.intel.text),
  );
}
