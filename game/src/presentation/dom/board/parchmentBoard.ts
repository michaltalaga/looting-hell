import type { Emit } from "../../../application/view/intent";
import type { MissionCardModel, MissionNameModel, MissionOfferModel } from "../../../application/view/missionCardModel";
import type { BoardScreenModel } from "../../../application/view/viewModel";
import { ways } from "../../ui/parts/ways";
import type { Child, Piece } from "../../ui/piece";
import { actionButton, box, card, drawing, headline, main, paragraph, section, title } from "../../ui/pieces";
import { Place } from "../../ui/place";
import type { Spot } from "../../space/spot";
import { el } from "../elements";
import { OnPage } from "../ui/kinds/drawing";
import { Ground } from "../ui/kinds/ground";
import { elementOf } from "../ui/pageSurface";
import type { LaidBoard, MissionBoardView, MissionPictures, SheetStrip } from "../../board/missionBoardView";
import { client, guards, opens, prize, tale } from "../../board/missionLines";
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

  /** What each picture is as a sheet's ground and as a print on it, the same for as long as sheets are drawn that way. */
  private readonly painted = new WeakMap<SheetDrawing, SheetPaints>();

  /** `drawing`: how the sheets are drawn now; asked each time they are. */
  constructor(pictures: MissionPictures, drawing: () => SheetDrawing) {
    this.pictures = pictures;
    this.drawing = drawing;
  }

  board(model: BoardScreenModel, emit: Emit): LaidBoard {
    const open = new OpenSheet();
    const places = model.missions.map((mission, index) => this.place(mission, { index, slidesLeft: index >= model.missions.length / 2 }, open, emit));
    const sheets = new Place();
    const element = elementOf(
      main(
        { name: "quest-board", label: model.heading, marks: { testid: "board-screen" } },
        headline({ name: "heading quest-board-name" }, model.heading),
        { ...box({ name: "quest-sheets", amounts: { sheets: places.length } }, ...places.map((place) => drawing(new OnPage(place.element))), places.length === 0 && paragraph({ name: "quest-none" }, model.none)), place: sheets },
        ways({ left: [actionButton(model.back, emit, "other")], right: [] }),
      ),
    );
    element.tabIndex = -1;
    let beside: (at: Spot) => void = () => undefined;
    open.closeFrom(element, (at) => beside(at));
    const flight = new SheetFlight(element, places.map(({ sheet }) => sheet));
    return {
      piece: drawing(new OnPage(element)),
      sheets,
      read: (where) => {
        element.dataset["reading"] = where;
        element.inert = where === "leaving";
      },
      takeKeys: () => element.focus({ preventScroll: true }),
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

  notice(mission: MissionCardModel, bill: Child): Piece {
    // Without the tale: the player has just read it where they took the mission.
    return this.beside(mission, prize(mission), client(mission), opens(mission), guards(mission), bill);
  }

  outcome(mission: MissionNameModel | null, told: Child): Piece {
    return this.beside(mission ?? NO_MISSION, told);
  }

  page(name: string, ...told: readonly Child[]): Piece {
    return this.beside({ missionId: "", name }, ...told);
  }

  /** A sheet of its own, held up beside what it is about. */
  private beside(mission: MissionNameModel, ...told: readonly Child[]): Piece {
    return this.sheet(mission, "quest-notice", 0, ...told);
  }

  /** A mission's place on the board: its sheet, and what is known of it, under the sheet until that is clicked anywhere. Nothing written there says so: its button has only a name to be read out. */
  private place(mission: MissionOfferModel, { index, slidesLeft }: { readonly index: number; readonly slidesLeft: boolean }, open: OpenSheet, emit: Emit): { readonly element: HTMLElement; readonly sheet: HTMLElement } {
    const { tilt, drop } = this.drawing().hang(index);
    const button = el("button", { className: "quest-open", attrs: { type: "button", "aria-label": mission.name, "data-focus": `mission ${mission.missionId}` } });
    const sheet = elementOf(this.sheet(mission, "quest-offer", index, prize(mission), drawing(new OnPage(button))));
    sheet.style.setProperty("--tilt", `${tilt}deg`);
    const details = elementOf(this.details(mission, index + 1, emit));
    const element = el("div", { className: `quest-place${slidesLeft ? " slides-left" : ""}` }, sheet, details);
    element.style.setProperty("--drop", String(drop));
    open.add({ place: element, button, details });
    return { element, sheet };
  }

  /** What is known of a mission, and the button that takes it on to who goes. */
  private details(mission: MissionOfferModel, index: number, emit: Emit): Piece {
    const { action } = mission;
    const written = section(
      { name: "quest-sheet quest-details", label: mission.name },
      tale(mission.description),
      client(mission),
      opens(mission),
      guards(mission),
      !action.enabled && action.reason && paragraph({ name: "quest-refusal" }, action.reason),
      actionButton(action, emit, "onward"),
    );
    return { ...written, ground: this.paints.paper(index) };
  }

  /** A sheet with a mission's name and print on it, on the parchment of this place on the board. */
  private sheet({ missionId, name }: MissionNameModel, look: string, index: number, ...told: readonly Child[]): Piece {
    const picture = this.pictures.get(missionId);
    const written = card({ name: `quest-sheet ${look}`, label: name, marks: { mission: missionId } }, title({}, name), picture && drawing(this.paints.print(picture), picture), ...told);
    return { ...written, ground: this.paints.paper(index) };
  }

  private get paints(): SheetPaints {
    const now = this.drawing();
    const paints = this.painted.get(now) ?? new SheetPaints(now);
    this.painted.set(now, paints);
    return paints;
  }
}

/** The parchments and prints of the sheets in one look. */
class SheetPaints {
  private readonly drawing: SheetDrawing;
  private readonly papers = new Map<string, Ground>();
  private readonly prints = new Map<string, OnPage>();

  constructor(drawing: SheetDrawing) {
    this.drawing = drawing;
  }

  /** The parchment of the sheet at this place on the board. */
  paper(index: number): Ground {
    const { paper: url } = this.drawing.hang(index);
    return kept(this.papers, url, () => new Ground((sheet) => {
      const undo = [this.drawing.mark(sheet), this.drawing.layPaper(sheet, url)];
      return () => undo.forEach((each) => each());
    }));
  }

  print(url: string): OnPage {
    return kept(this.prints, url, () =>
      new OnPage(() => {
        const print = this.drawing.print(url);
        print.classList.add("quest-picture");
        return print;
      }));
  }
}

function kept<T>(all: Map<string, T>, key: string, make: () => T): T {
  const there = all.get(key) ?? make();
  all.set(key, there);
  return there;
}
