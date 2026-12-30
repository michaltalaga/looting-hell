import type { Emit } from "../../application/view/intent";
import type { MusterChoiceModel, MusterScreenModel } from "../../application/view/viewModel";
import type { MissionBoardView } from "../board/missionBoardView";
import type { CampStyles } from "../camp/campStyles";
import { Changes } from "../ui/changes";
import { ways } from "../ui/parts/ways";
import type { PieceOf } from "../ui/piece";
import { actionButton, aside, box, group, head, headline, live, main, paragraph } from "../ui/pieces";
import { Place } from "../ui/place";
import { billOf } from "./billOf";
import { musterNumbers } from "./musterNumbers";
import type { MusterPlace, MusterView, MusterViewMaker } from "./musterView";
import "../camp/camp.css";
import "./muster.css";

/** How long the band is still drawn as it goes dark over it on the way into a battle, in ms. */
const GOING_DARK = 700;

/** The band on show, kept for as long as a team is picked from it. */
interface Shown {
  /** Whose band it is, and the style it is drawn in. */
  readonly key: string;
  /** The part of the screen that is left for the band, and the mission's sheet with the bill on it. */
  readonly room: Place;
  readonly sheet: Place;
  readonly changes: Changes;
  model: MusterScreenModel;
  emit: Emit;
  view: MusterView | null;
  /** Those picked have set out: nothing is left to be read or clicked, only the picture. */
  hasSetOut: boolean;
  /** Told of any click and any key while they are on their way, as the player has seen enough of it. */
  enough: (() => void) | null;
  /** Going dark on the way into a battle, to be gone when this timer runs out. */
  leaving: ReturnType<typeof setTimeout> | null;
}

/**
 * Picking a team: the band as its view shows it, each to be clicked, and beside it the mission's notice with the bill on it,
 * which grows with everyone picked. The numbers behind it are folded away in a tray.
 */
export class MusterScreen {
  private readonly quests: Pick<MissionBoardView, "notice">;
  private readonly styles: CampStyles;
  private readonly standIn: MusterViewMaker;
  private readonly hear: MusterPlace["hear"];
  private shown: Shown | null = null;

  /** The band is drawn in the style the camp is drawn in, or by `standIn` where that can't be drawn. `hear` is told of what is to be heard there. */
  constructor(quests: Pick<MissionBoardView, "notice">, styles: CampStyles, standIn: MusterViewMaker, hear?: MusterPlace["hear"]) {
    this.quests = quests;
    this.styles = styles;
    this.standIn = standIn;
    this.hear = hear;
  }

  /** All of the screen, which goes on changing by itself. `inBattle`: those picked are on their way into a battle, which needs the room the band takes: it goes dark, and is gone. */
  show(model: MusterScreenModel, emit: Emit, inBattle = false): PieceOf<"live"> {
    const key = `${model.warbandType} ${this.styles.chosen.id}`;
    if (this.shown && (this.shown.key !== key || (this.shown.leaving !== null && !inBattle))) this.dispose();
    const shown = this.shown ??= this.opened(key, model, emit);
    Object.assign(shown, { model, emit });
    shown.view?.show(model.choices, model.drolleries);
    if (inBattle)
      shown.leaving ??= setTimeout(() => {
        letGo(shown);
        shown.changes.tell();
      }, GOING_DARK);
    return live(shown.changes.listen, () => this.pieceOf(shown));
  }

  /** Has those picked set out for their mission, with nothing over the picture. Resolves once that has been seen; any click or key is enough of it. */
  async setOut(): Promise<void> {
    const { shown } = this;
    if (!shown?.view) return;
    shown.hasSetOut = true;
    const seenEnough = new Promise<void>((resolve) => {
      shown.enough = resolve;
    });
    shown.changes.tell();
    await Promise.race([shown.view.setOut(), seenEnough]);
    shown.enough = null;
    shown.changes.tell();
  }

  /** The player has turned to something else. */
  dispose(): void {
    if (!this.shown) return;
    if (this.shown.leaving !== null) clearTimeout(this.shown.leaving);
    letGo(this.shown);
    this.shown = null;
  }

  /** The band in the style the camp is drawn in, or as its stand-in shows it. */
  private opened(key: string, model: MusterScreenModel, emit: Emit): Shown {
    const shown: Shown = { key, room: new Place(), sheet: new Place(), changes: new Changes(), model, emit, view: null, hasSetOut: false, enough: null, leaving: null };
    const setting = this.styles.settingFor(model.warbandType);
    const showWith = (make: MusterViewMaker) => {
      if (this.shown !== shown || shown.leaving !== null) return;
      const press = ({ intent }: MusterChoiceModel) => shown.emit(intent);
      shown.view = make(setting, { room: shown.room, sheet: shown.sheet, press, hear: this.hear });
      shown.view.show(shown.model.choices, shown.model.drolleries);
      shown.changes.tell();
    };
    this.styles.chosen.muster().then(showWith).catch((error: unknown) => {
      console.warn("The band couldn't be shown in 3D while a team is picked", error);
      showWith(this.standIn);
    });
    return shown;
  }

  private pieceOf({ model, emit, room, sheet, view, hasSetOut, enough }: Shown): PieceOf<"part"> {
    const bill = billOf(model.costs);
    return {
      ...main(
        { name: `screen muster${hasSetOut ? " setting-out" : ""}`, label: model.heading, marks: { testid: "muster-screen" } },
        group({ name: "muster-stage", label: "Band" }, view?.piece),
        { ...box({ name: "muster-room", unread: true }), place: room },
        { ...aside({ name: "quest-beside muster-side", label: "The mission", marks: { testid: "muster-mission" } }, model.mission ? this.quests.notice(model.mission, bill) : box({ name: "box" }, bill)), place: sheet },
        model.ask && head({ name: "muster-question" }, headline({ name: "heading" }, model.heading), paragraph({ name: "gold" }, model.ask)),
        ways({ left: [actionButton(model.toCamp, emit, "other"), musterNumbers(model)], right: [actionButton(model.fight, emit, "other"), actionButton(model.fightOnBoard, emit, "onward")] }),
      ),
      anything: enough ?? undefined,
    };
  }
}

/** Lets go of the band's view, once. */
function letGo(shown: Shown): void {
  shown.view?.dispose();
  shown.view = null;
}
