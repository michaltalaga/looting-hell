import type { BoardScreenModel, CampScreenModel } from "../../application/view/viewModel";
import type { LaidBoard, MissionBoardView } from "../dom/board/missionBoardView";
import { PICKED } from "../dom/clicks";
import type { Emit } from "../dom/elements";
import { ARROW_ICON, actionButton, el, icon } from "../dom/elements";
import { logo } from "../dom/logo";
import { optionSwitch } from "../dom/optionSwitch";
import { StylePicker } from "../battle/stylePicker";
import { campCard } from "./campCards";
import "./camp.css";
import type { CampScene, CampSceneMaker, CampSceneModel, CampTarget, SheetsOver } from "./campScene";
import type { CampStyle, CampStyles } from "./campStyles";
import type { Room } from "./road/missionBoard";
import { Whereabouts } from "./road/whereabouts";
import { StatusFold } from "./statusFold";
import type { FighterTypeEditor } from "./typeEditor";

/** A view of the camp the player may switch to, such as the camp itself or the band side by side; loaded, in the style the camp is drawn in, only when chosen. */
export interface CampSceneKind {
  readonly id: string;
  readonly name: string;
  load(style: CampStyle): Promise<CampSceneMaker>;
}

/** On a screen narrower than this, in pixels, a card lies over the view instead of beside it. */
const WIDE_ENOUGH = 900;

/** What the camp screen is drawn with: the views to switch between, and what each warband's camp is made of. */
export interface CampScreenParts {
  readonly kinds: readonly CampSceneKind[];
  /** The kind shown first, by id. */
  readonly chosen: string;
  /** Keeps the player's choice of kind for next time. */
  readonly remember: (kindId: string) => void;
  /** The kind shown where the one chosen can't be, as the 3D one in a browser that draws no 3D. */
  readonly fallback: string;
  /** How the camp is drawn. */
  readonly styles: CampStyles;
  /** What the camp opens with a card of. */
  readonly opensOn?: CampTarget | null;
  /** Edits the types of the band's fighters, on a machine where that can be done. */
  readonly typeEditor?: FighterTypeEditor;
}

/**
 * Where the missions are read. On `planks`, painted ones that fill the screen, while no view has a board standing in
 * it; in a view that has, the player is `coming` up to that board, and once `there` the camp is seen round the sheets,
 * which follow them for a while as they are `leaving`.
 */
type Reading = "planks" | "coming" | "there" | "leaving";

/**
 * The camp between fights, the game's main screen: a scene the player clicks in, with what they pick shown on
 * a card beside it. The ways on, to the missions and to hire, stand in the camp itself, and the missions are read
 * there too. Each view is kept once made, put away while another is looked at, and only told what changed; they are
 * made again when the warband changes, or how the camp is drawn.
 */
export class CampScreen {
  readonly element: HTMLElement;
  private readonly parts: CampScreenParts;
  private readonly missions: MissionBoardView;
  private readonly stage: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly stylePicker: StylePicker;
  private model: CampScreenModel | null = null;
  private emit: Emit = () => undefined;
  private selected: CampTarget | null = null;
  private kind: string;
  /** The views made so far of this warband's camp, by kind; null while one is being made. */
  private readonly scenes = new Map<string, CampScene | null>();
  private warband: string | null = null;
  /** Where in this warband's camp the player is, whatever it is drawn in. */
  private whereabouts = new Whereabouts();
  /** Whether a view couldn't be shown here, as the 3D one in a browser that draws no 3D: then the board in it can't be clicked. */
  private viewMissing = false;
  private readonly logo = logo();
  private readonly statuses = new StatusFold();
  /** The missions laid out to be read, and where; null while the player is about the camp. */
  private laid: LaidBoard | null = null;
  /** The missions just read, on their way back to the board that stands in the camp. */
  private left: LaidBoard | null = null;
  /** Leaves the missions for the camp, while they are read. */
  private goBack: (() => void) | null = null;
  private reading: Reading = "planks";

  constructor(parts: CampScreenParts, missions: MissionBoardView) {
    this.parts = parts;
    this.missions = missions;
    this.selected = parts.opensOn ?? null;
    this.kind = parts.kinds.some((kind) => kind.id === parts.chosen) ? parts.chosen : (parts.kinds[0]?.id ?? "");
    this.stage = el("div", { className: "camp-stage" });
    this.hud = el("div", { className: "camp-hud" });
    this.stylePicker = new StylePicker(parts.styles.offered, parts.styles.chosen.id, (styleId) => this.drawIn(styleId), "Change how the camp is drawn");
    this.element = el("section", { className: "screen camp", attrs: { "data-testid": "camp-screen" } }, this.stage, this.hud);
    this.element.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (this.goBack) this.goBack();
      else if (this.selected) this.select(null);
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
    for (const scene of this.scenes.values()) scene?.setShown(false);
  }

  dispose(): void {
    this.laid?.element.remove();
    this.laid = null;
    this.goBack = null;
    this.model = null;
    this.showReading();
    this.dropScenes();
    this.warband = null;
  }

  private dropScenes(): void {
    // Sheets on their way back have no board left to go back to.
    this.putAwayLeft();
    for (const scene of this.scenes.values()) scene?.dispose();
    this.scenes.clear();
  }

  /** Shows the view of the kind chosen, made the first time it is; the others are put away. */
  private ensureScene(model: CampScreenModel): void {
    if (model.warbandType !== this.warband) {
      this.dropScenes();
      this.whereabouts = new Whereabouts();
      this.warband = model.warbandType;
    }
    if (!this.scenes.has(this.kind)) this.make(this.kind, model.warbandType);
    this.showChosen();
  }

  private make(kindId: string, warband: string): void {
    const kind = this.parts.kinds.find((candidate) => candidate.id === kindId);
    if (!kind) return;
    this.scenes.set(kindId, null);
    const { styles } = this.parts;
    const style = styles.chosen;
    const setting = styles.settingFor(warband);
    const isWanted = () => this.warband === warband && styles.chosen === style && this.scenes.get(kindId) === null;
    kind.load(style).then((make) => {
      if (!isWanted()) return;
      this.scenes.set(kindId, make(setting, (target) => this.pick(target), (missions) => this.missions.strip(missions), this.whereabouts));
      this.showChosen();
      if (this.laid && this.kind === kindId) this.comeUp(false);
      if (this.kind === kindId) this.openOn(kindId);
      this.draw();
    }).catch((error: unknown) => {
      console.warn(`The camp couldn't be shown as ${kindId}`, error);
      if (!isWanted()) return;
      this.scenes.delete(kindId);
      this.viewMissing = true;
      if (this.kind === kindId && kindId !== this.parts.fallback) this.turnTo(this.parts.fallback);
    });
  }

  /** Brings the viewer up to the board standing in the view shown, if it has one, right behind the sheets. */
  private comeUp(walks: boolean): void {
    const board = this.scenes.get(this.kind)?.board;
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

  /** The sheets go back to the board they hang on in the view shown, if it has one. */
  private leaveBoard(): void {
    const laid = this.laid;
    const board = this.scenes.get(this.kind)?.board;
    this.laid = null;
    this.goBack = null;
    if (laid && board && this.reading !== "planks") {
      this.left = laid;
      laid.keepPlaces();
      laid.element.inert = true;
      laid.element.dataset["reading"] = "leaving" satisfies Reading;
    } else {
      laid?.element.remove();
    }
    this.reading = "planks";
    board?.goBack().then(() => {
      if (this.left === laid) this.putAwayLeft();
    }).catch((error: unknown) => console.warn("The mission board couldn't be left", error));
    this.showReading();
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

  private showChosen(): void {
    const chosen = this.scenes.get(this.kind);
    for (const [kindId, scene] of this.scenes) {
      if (!scene) continue;
      scene.element.hidden = kindId !== this.kind;
      scene.setShown(kindId === this.kind);
    }
    const made = [...this.scenes.values()].flatMap((scene) => (scene ? [scene.element] : []));
    this.stage.replaceChildren(...made, ...(chosen ? [] : [el("p", { className: "camp-loading muted" }, "Setting up camp…")]));
  }

  /** Draws the camp in another style from now on, whichever view of it is looked at. */
  private drawIn(styleId: string): void {
    this.parts.styles.choose(styleId);
    this.dropScenes();
    if (this.model) this.render(this.model, this.emit);
  }

  /** The board of missions, wherever a scene has it standing, leaves the camp; anything else shows its card. */
  private pick(target: CampTarget): void {
    this.element.dispatchEvent(new Event(PICKED, { bubbles: true }));
    if (target.kind === "missions") {
      if (this.model) this.emit(this.model.toMissions.intent);
    } else {
      this.select(target);
    }
  }

  private select(target: CampTarget | null): void {
    this.selected = target;
    this.draw();
  }

  private switchTo(kindId: string): void {
    if (kindId === this.kind) return;
    this.parts.remember(kindId);
    this.turnTo(kindId);
  }

  private turnTo(kindId: string): void {
    this.kind = kindId;
    if (this.model) this.ensureScene(this.model);
    this.openOn(kindId);
    this.draw();
  }

  /** A view that leaves room for a card at its side opens with one, so the player sees at once what a card tells. */
  private openOn(kindId: string): void {
    const scene = this.scenes.get(kindId);
    if (!this.model || !scene || this.element.clientWidth < WIDE_ENOUGH) return;
    this.selected = scene.opensOn(sceneModelOf(this.model, this.selected));
  }

  private draw(): void {
    const model = this.model;
    if (!model) return;
    const card = this.selected ? campCard(this.selected, model, this.emit, this.parts.styles.settingFor(model.warbandType), { statuses: this.statuses, editor: this.parts.typeEditor }) : null;
    if (this.selected && !card) this.selected = null;
    this.scenes.get(this.kind)?.show(sceneModelOf(model, this.selected));
    this.element.setAttribute("aria-label", model.homeName);
    const parts = [
      // Where no 3D is drawn there are no looks to choose between.
      el("div", { className: "camp-top" }, this.logo, optionSwitch("What is shown", this.parts.kinds, this.kind, (id) => this.switchTo(id)), this.viewMissing ? this.toMissions(model) : this.stylePicker.element),
      card ? el("aside", { className: "camp-card-slot", attrs: { "aria-label": "Chosen" } }, card, this.closeButton()) : null,
    ];
    this.hud.replaceChildren(...parts.filter((part): part is HTMLElement => part !== null));
  }

  /** Leaves for the board of missions, for a player who can't click the one standing in the camp. */
  private toMissions(model: CampScreenModel): HTMLButtonElement {
    const button = actionButton(model.toMissions, this.emit, "button button-primary button-small");
    button.append(icon(ARROW_ICON, 18));
    return button;
  }

  private closeButton(): HTMLButtonElement {
    return el("button", { className: "camp-card-close", attrs: { type: "button", "aria-label": "Close" }, onClick: () => this.select(null) }, "×");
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
      levelLabel: improvement.levelLabel,
    })),
    band: model.roster.map(({ fighterId, recruitId, figure, recovering, owed, level, wounds }) => ({ id: fighterId, recruitId, figure, recovering, owed, level, wounds })),
    missions: model.missions,
    selected,
  };
}
