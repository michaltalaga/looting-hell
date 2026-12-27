import type { RandomSource } from "../../domain/ports/randomSource";
import type { BoardScreenModel, CampScreenModel, RosterRowModel } from "../../application/view/viewModel";
import type { LaidBoard, MissionBoardView, Point } from "../dom/board/missionBoardView";
import { PICKED } from "../dom/clicks";
import type { Emit } from "../dom/elements";
import { ARROW_ICON, actionButton, el, icon } from "../dom/elements";
import { campCard } from "./campCards";
import "./camp.css";
import { cardSlot } from "./cardSlot";
import type { CampListener } from "./campMoments";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneFighter, SheetsOver } from "./campScene";
import type { CampStyles } from "./campStyles";
import { Hiring } from "./hiring";
import { PromptFold } from "./promptFold";
import type { Room } from "./road/missionBoard";
import { NOTHING_SEEN } from "./road/seenBand";
import type { SeenBandMemory } from "./road/seenBand";
import { Whereabouts } from "./road/whereabouts";
import { SmallTalk } from "./smallTalk";
import { StatusFold } from "./statusFold";
import type { SteeringHint } from "./steeringHint";
import type { FighterTypeEditor } from "./typeEditor";

/** What the camp screen is drawn with. */
export interface CampScreenParts {
  /** How the camp is drawn. */
  readonly styles: CampStyles;
  /** Shown in place of the camp in a browser that can't draw it in 3D: everything that can be picked there. */
  readonly standIn: CampSceneMaker;
  /** Rolls what is only for show, such as what a smith is making. */
  readonly dice: RandomSource;
  /** Keeps how the player saw the band last, also for when the page is loaded anew; without it, that is kept for as long as this page is open. */
  readonly seen?: SeenBandMemory;
  /** What the camp opens with a card of. */
  readonly opensOn?: CampTarget | null;
  /** Told what happens in the camp before the player's eyes. */
  readonly hear?: CampListener;
  /** Says how to look about the camp, until the player knows. */
  readonly hint?: SteeringHint;
  /** Edits the types of the band's fighters, on a machine where that can be done. */
  readonly typeEditor?: FighterTypeEditor;
  /** Whether villagers can be told on their cards what to do next, for whoever wants to see it. */
  readonly promptsVillagers?: boolean;
}

/**
 * Where the missions are read. On `planks`, painted ones that fill the screen, while there is no camp with a board
 * standing in it; in one that has it, the player is `coming` up to that board, and once `there` the camp is seen round
 * the sheets, which follow them for a while as they are `leaving`.
 */
type Reading = "planks" | "coming" | "there" | "leaving";

/**
 * The camp between fights, the game's main screen: a scene the player clicks in, with what they pick shown on
 * a card beside it. The ways on, to the missions and to hire, stand in the camp itself, and the missions are read
 * there too. The scene is kept once made, rests while the player is on another screen, and is only told what changed; it
 * is made again when the warband changes, or the game's look.
 */
export class CampScreen {
  readonly element: HTMLElement;
  private readonly parts: CampScreenParts;
  private readonly typeEditor: FighterTypeEditor | undefined;
  private readonly missions: MissionBoardView;
  private readonly stage: HTMLElement;
  private readonly hud: HTMLElement;
  private model: CampScreenModel | null = null;
  private emit: Emit = () => undefined;
  private selected: CampTarget | null = null;
  /** This warband's camp, once made. */
  private scene: CampScene | null = null;
  /** Stands for the scene being made now, so that one no longer wanted by the time it has loaded is dropped. */
  private making: object | null = null;
  /** Whether the stand-in is shown, as this browser draws no 3D. */
  private isStoodIn = false;
  private warband: string | null = null;
  /** Where in this warband's camp the player is, whatever it is drawn in. */
  private whereabouts: Whereabouts;
  private readonly smallTalk = new SmallTalk();
  private readonly statuses = new StatusFold();
  private readonly prompts = new PromptFold();
  private readonly hiring = new Hiring(() => {
    this.draw();
    return this.hud;
  });
  /** The missions laid out to be read, and where; null while the player is about the camp. */
  private laid: LaidBoard | null = null;
  /** The missions just read, on their way back to the board that stands in the camp. */
  private left: LaidBoard | null = null;
  /** Leaves the missions for the camp, while they are read. */
  private goBack: (() => void) | null = null;
  private reading: Reading = "planks";

  constructor(parts: CampScreenParts, missions: MissionBoardView) {
    this.parts = parts;
    this.typeEditor = parts.typeEditor && this.restingUnder(parts.typeEditor);
    this.missions = missions;
    this.whereabouts = new Whereabouts(parts.seen && { seen: parts.seen }, parts.dice.next());
    this.selected = parts.opensOn ?? null;
    this.stage = el("div", { className: "camp-stage" });
    this.hud = el("div", { className: "camp-hud" });
    this.element = el("section", { className: "screen camp", attrs: { "data-testid": "camp-screen" } }, this.stage, this.hud);
    this.element.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (this.goBack) this.goBack();
      else if (this.selected && !this.hiring.stepBack()) this.select(null);
    });
  }

  render(model: CampScreenModel, emit: Emit): HTMLElement {
    this.model = model;
    this.emit = emit;
    if (this.laid) this.leaveBoard();
    this.ensureScene(model);
    this.draw();
    return this.element;
  }

  /** The missions, read at the board that stands in the camp: from the camp the player walks up to it. */
  renderBoard(board: BoardScreenModel, emit: Emit): HTMLElement {
    const walks = this.laid === null && this.model !== null && this.element.isConnected;
    const isNew = this.laid === null;
    this.model = board.camp;
    this.emit = emit;
    this.selected = null;
    this.laid?.element.remove();
    this.putAwayLeft();
    this.laid = this.missions.board(board, emit);
    this.goBack = () => emit(board.back.intent);
    this.laid.onBeside((at) => this.leaveBeside(at));
    if (isNew) this.reading = "planks";
    this.element.append(this.laid.element);
    this.ensureScene(board.camp);
    this.draw();
    if (isNew) this.comeUp(walks);
    this.showReading();
    return this.element;
  }

  /** Puts the camp away while the player is on another screen, to be found as it was. */
  rest(): void {
    this.scene?.setShown(false);
  }

  /** Drops the camp as it is drawn, as the game's look has changed: it is made anew when next shown. Missions being read stay before the player, on planks until there is a board behind them again. */
  redress(): void {
    this.dropScene();
    this.reading = "planks";
    this.showReading();
  }

  dispose(): void {
    this.laid?.element.remove();
    this.laid = null;
    this.goBack = null;
    this.model = null;
    this.showReading();
    this.dropScene();
    // Back from a battle, the player comes in anew, and sees what has been built and who fell meanwhile.
    this.whereabouts = new Whereabouts(this.whereabouts, this.parts.dice.next());
    // Whoever went comes home before the eyes of a player who saw the battle's end here, but never the camp before it.
    this.whereabouts.seen.band ??= NOTHING_SEEN;
  }

  private dropScene(): void {
    // Sheets on their way back have no board left to go back to.
    this.putAwayLeft();
    this.scene?.dispose();
    this.scene = null;
    this.making = null;
  }

  /** The same editor, with the camp it covers resting while it is open, as it draws in 3D itself. */
  private restingUnder(editor: FighterTypeEditor): FighterTypeEditor {
    return {
      open: (warbandTypeId, fighter) => {
        this.scene?.setShown(false);
        editor.open(warbandTypeId, fighter, () => this.scene?.setShown(true));
      },
    };
  }

  /** Shows the warband's camp, made the first time it is. */
  private ensureScene(model: CampScreenModel): void {
    if (this.warband !== null && model.warbandType !== this.warband) {
      this.dropScene();
      this.whereabouts = new Whereabouts(undefined, this.parts.dice.next());
    }
    this.warband = model.warbandType;
    if (!this.scene && !this.making) this.make(this.parts.styles.settingFor(model.warbandType));
    this.scene?.setShown(true);
    const shown = this.scene?.element ?? el("p", { className: "camp-loading muted" }, "Setting up camp…");
    if (shown !== this.stage.firstElementChild) this.stage.replaceChildren(shown);
  }

  private make(setting: CampSetting): void {
    const { styles, standIn, hint } = this.parts;
    const hear: CampListener = (moment) => {
      this.parts.hear?.(moment);
      hint?.hear(moment);
    };
    const making = {};
    this.making = making;
    const raise = (makeScene: CampSceneMaker) => {
      if (this.making !== making || !this.model) return;
      this.scene = makeScene(setting, (target) => this.pick(target), (missions) => this.missions.strip(missions), this.whereabouts, hear, () => this.roomBesideCard());
      this.isStoodIn = makeScene === standIn;
      this.making = null;
      this.ensureScene(this.model);
      if (this.laid) this.comeUp(false);
      this.draw();
    };
    styles.chosen.camp().then(raise).catch((error: unknown) => {
      console.warn("The camp couldn't be shown in 3D", error);
      raise(standIn);
    });
  }

  /** Brings the viewer up to the board standing in the camp, if it has one, right behind the sheets. */
  private comeUp(walks: boolean): void {
    const board = this.scene?.board;
    if (!board) return;
    if (walks) this.reading = "coming";
    const sheets: SheetsOver = { room: () => this.roomForSheets(), follow: (nailed, way) => (this.laid ?? this.left)?.follow(nailed, way) ?? false };
    board.comeUp(sheets, !walks).then(() => {
      if (!this.laid) return;
      this.reading = "there";
      this.showReading();
      if (walks) this.laid.element.focus({ preventScroll: true });
    }).catch((error: unknown) => console.warn("The mission board couldn't be come up to", error));
  }

  /** The sheets go back to the board they hang on in the camp, if it has one; at once, unless the player was just reading them. */
  private leaveBoard(): void {
    const walks = this.element.isConnected;
    const laid = this.laid;
    const board = this.scene?.board;
    this.laid = null;
    this.goBack = null;
    if (laid && board && walks && this.reading !== "planks") {
      this.left = laid;
      laid.keepPlaces();
      laid.element.inert = true;
      laid.element.dataset["reading"] = "leaving" satisfies Reading;
    } else {
      laid?.element.remove();
    }
    this.reading = "planks";
    board?.goBack(!walks).then(() => {
      if (this.left === laid) this.putAwayLeft();
    }).catch((error: unknown) => console.warn("The mission board couldn't be left", error));
    this.showReading();
  }

  /** Whoever clicks beside the board they stand before goes back into the camp. */
  private leaveBeside(at: Point): void {
    if (this.reading !== "there" || this.scene?.board?.isAt(at) !== false) return;
    this.element.dispatchEvent(new Event(PICKED, { bubbles: true }));
    this.goBack?.();
  }

  private putAwayLeft(): void {
    this.left?.element.remove();
    this.left = null;
  }

  private showReading(): void {
    this.element.classList.toggle("reading", this.laid !== null);
    if (this.laid) this.laid.element.dataset["reading"] = this.reading;
  }

  /** The part of the view the sheets take, as much of them as is in sight. */
  private roomForSheets(): Room {
    const view = this.element.getBoundingClientRect();
    const sheets = this.laid?.sheets.getBoundingClientRect() ?? view;
    const [left, top] = [Math.max(sheets.left, view.left), Math.max(sheets.top, view.top)];
    return { left: left - view.left, top: top - view.top, wide: Math.min(sheets.right, view.right) - left, high: Math.min(sheets.bottom, view.bottom) - top };
  }

  /** The part of the view the open card leaves free: beside it, no higher than it, as the gold and the menu lie along the top, or over it where it is as wide as the view. */
  private roomBesideCard(): Room {
    const view = this.element.getBoundingClientRect();
    const card = this.hud.querySelector(".camp-card-slot")?.getBoundingClientRect();
    if (!card) return { left: 0, top: 0, wide: view.width, high: view.height };
    const [beside, over] = [card.left - view.left, card.top - view.top];
    return beside * view.height > view.width * over ? { left: 0, top: over, wide: beside, high: view.height - over } : { left: 0, top: 0, wide: view.width, high: over };
  }

  /** The board of missions leaves the camp, anything else shows its card, and a click beside them all closes the one open. */
  private pick(target: CampTarget | null): void {
    if (!target && !this.selected) return;
    this.element.dispatchEvent(new Event(PICKED, { bubbles: true }));
    if (target?.kind === "missions") {
      if (this.model) this.emit(this.model.toMissions.intent);
    } else {
      this.select(target);
    }
  }

  private select(target: CampTarget | null): void {
    if (target?.kind === "villager") this.smallTalk.comeUpTo(target.id);
    this.hiring.leave();
    this.selected = target;
    this.draw();
  }

  private draw(): void {
    const model = this.model;
    if (!model) return;
    const card = this.selected ? campCard(this.selected, model, this.emit, this.parts.styles.settingFor(model.warbandType), { smallTalk: this.smallTalk, hiring: this.hiring, statuses: this.statuses, editor: this.typeEditor, prompts: this.prompts, prompter: this.parts.promptsVillagers ? this.scene?.prompter : undefined }) : null;
    if (this.selected && !card) this.selected = null;
    this.scene?.show(sceneModelOf(model, this.selected));
    this.element.setAttribute("aria-label", model.homeName);
    const parts = [
      this.isStoodIn ? this.toMissions(model) : this.parts.hint?.element,
      card && cardSlot(card, () => this.select(null)),
    ];
    this.hud.replaceChildren(...parts.filter((part) => part != null));
  }

  /** Leaves for the board of missions, for a player who can't click the one standing in the camp. */
  private toMissions(model: CampScreenModel): HTMLButtonElement {
    const button = actionButton(model.toMissions, this.emit, "onward", "camp-to-missions");
    button.append(icon(ARROW_ICON, 18));
    return button;
  }
}

/** What the scene shows of the camp's model. */
function sceneModelOf(model: CampScreenModel, selected: CampTarget | null): CampSceneModel {
  return {
    buildings: model.improvements.map((improvement) => ({
      id: improvement.improvementId,
      name: improvement.name,
      kindName: improvement.kindName,
      status: improvement.status,
      level: improvement.level,
      maxLevel: improvement.maxLevel,
      raised: improvement.raised,
      levelLabel: improvement.levelLabel,
    })),
    band: model.roster.map(sceneFighterOf),
    dead: model.dead.map(sceneFighterOf),
    lastBattle: model.lastBattle,
    missions: model.missions,
    selected,
  };
}

function sceneFighterOf({ fighterId, recruitId, lastingInjuries, figure, recovering, owed, level, advances, wounds }: RosterRowModel): SceneFighter {
  return { id: fighterId, recruitId, lastingInjuries, figure, recovering, owed, level, advances, wounds };
}
