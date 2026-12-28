import type { TacticalBattle } from "../../../application/battle/tactics/tacticalBattle";
import type { TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import type { TacticalViewModel } from "../../../application/battle/tactics/tacticalModel";
import type { TacticalView } from "../../../application/battle/tactics/tacticalView";
import type { BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import { propsOfThings } from "../../../domain/battle/thingsLying";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { PartDefinition } from "../../../domain/model/look";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import { SHOWS_MORE } from "../../dom/cameraKeys";
import { el } from "../../dom/elements";
import type { EngineFactory } from "../babylon/battleStage";
import { BattleViewport } from "../battleViewport";
import { BlowMarks } from "../blows/blowMarks";
import type { BoardLook } from "../boardLook";
import type { GridStage } from "../boardStage";
import type { EndingScript } from "../ending/battleEnding";
import { EyeOnChosen } from "../eyeOnChosen";
import { spillageOf } from "../fighterFigure";
import { sideLight } from "../footLight";
import type { OpeningScript } from "../opening/battleOpening";
import { StylePicker } from "../stylePicker";
import { BattleFigures } from "./battleFigures";
import { battleSigns, battleTags } from "./battleTags";
import type { CardOf } from "./fighterDetails";
import { BoardOrders } from "./screen/boardOrders";
import { Floors } from "./screen/floors";
import { Interludes } from "./screen/interludes";
import { Panels } from "./screen/panels";
import "../../dom/common.css";
import "../../dom/uiKit.css";
import "../battleScreen.css";
import "./tactics.css";

/** What a turn-based battle's screen draws besides the battle: its grid, and the scenery and parts its models need. */
export interface TacticsScene {
  readonly battle: TacticalBattle;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
  readonly parts: readonly PartDefinition[];
  /** The prop that small finds are carried in; none: it is seen on nobody. */
  readonly pack?: string;
  /** Whoever follows the battle frame by frame as the player sees it, such as its footsteps. */
  readonly follow?: (shown: BattleState) => void;
}

/**
 * The turn-based battle's screen: the 3D board with its hexes filling the window, and over it the panels and what plays
 * between the battle's moments, such as its opening and its ending, which the panels wait for. What each of these
 * shows, how each fighter looks, which floor of the houses is seen and what the mouse and the keys ask for are pieces
 * of their own; this one draws the board, frame by frame.
 */
export class TacticsScreen implements TacticalView {
  private readonly element: HTMLElement;
  private readonly viewport: BattleViewport<GridStage>;
  private readonly panels: Panels;
  private readonly interludes: Interludes;
  private readonly floors = new Floors();
  private readonly orders: BoardOrders;
  private readonly eye = new EyeOnChosen();
  private readonly blows = new BlowMarks();
  private look: BoardLook;
  private scene: TacticsScene | null = null;
  private figures: BattleFigures | null = null;
  private stopListening: Unsubscribe | null = null;

  constructor(root: HTMLElement, makeEngine: EngineFactory, look: BoardLook) {
    const { emit, floors } = this;
    this.look = look;
    this.blows.drawIn(look.squares);
    const viewport = this.viewport = new BattleViewport(makeEngine, look.stage, root.ownerDocument);
    this.element = el("div", { className: "battle-screen tactics in-kit", attrs: { "data-state": "loading", "data-testid": "hex-battle" } });
    const interludes = this.interludes = new Interludes(this.element);
    this.panels = new Panels({
      emit,
      goTo: (fighterId) => this.goTo(fighterId),
      pointAt: (fighterId) => this.orders.pointAtPortrait(fighterId),
      portraitOf: (fighterId) => this.portraitOf(fighterId),
      detailsOpened: (isOpen) => this.element.toggleAttribute("data-details", isOpen),
      isEndTold: () => interludes.isEnding,
      leave: (intent) => interludes.leave(() => emit(intent)),
    });
    const { slots, portraits, details } = this.panels;
    this.orders = new BoardOrders({ viewport, battle: () => this.scene?.battle ?? null, interludes, floors, tell: (why) => this.panels.tell(why), closeDetails: () => details.close(), emit });
    const { canvas, light, box, tags, frameRate } = viewport;
    this.element.append(canvas, light, box, tags, this.blows.element, details.element, slots.bar, el("div", { className: "side-slot first" }, portraits.band.element), el("div", { className: "side-slot last" }, portraits.enemies.element), floors.element, slots.hint, slots.ways, interludes.walkingSign.element, slots.banner, frameRate);
    root.append(this.element);
    viewport.attach(this.orders);
  }

  /** The board as drawn now. */
  get stage(): GridStage {
    return this.viewport.stage;
  }

  /** What the page itself lays over the board, such as the choices of the trial battle: the view keeps clear of it. */
  get pagePanels(): Element[] {
    return this.panels.pagePanels;
  }

  /** Lets the player choose how the battle is drawn, among these looks from now on: the one of the same name as the last is worn at once. `remember` keeps the choice. */
  offerLooks(looks: readonly BoardLook[], remember: (id: string) => void): void {
    const wear = (id: string) => {
      const look = looks.find((each) => each.id === id);
      if (look) this.wear(look);
    };
    wear(this.look.id);
    const picker = new StylePicker(looks, this.look.id, (id) => {
      wear(id);
      remember(id);
    });
    this.panels.lookSlot.replaceChildren(picker.element);
  }

  /** Opens the battle with a splash and a flight over the board, and each fight in it with a sign; without this, they start at once. */
  openWith(script: OpeningScript): void {
    this.interludes.openWith(script);
  }

  /** Ends the battle with a splash over its last fall; without this, its banner shows at once. */
  endWith(script: EndingScript): void {
    this.interludes.endWith(script);
  }

  /** Puts options that have nothing to do with this battle, such as those of the whole game, in its bar. */
  offerOptions(...options: readonly HTMLElement[]): void {
    this.panels.optionsSlot.replaceChildren(...options);
  }

  /** Lets the player open the card of any of their fighters over the board. */
  offerDetails(cardOf: CardOf): void {
    this.panels.details.offer(cardOf);
  }

  /** Starts drawing this battle and passing it what the player does. */
  connect(scene: TacticsScene): void {
    this.scene = scene;
    this.stopListening = scene.battle.listen((event) => this.hear(event));
    this.dress(scene);
    this.viewport.run((seconds) => this.frame(seconds));
    this.viewport.canvas.focus();
  }

  show(model: TacticalViewModel): void {
    this.element.setAttribute("data-phase", model.phase);
    if (model.banner && this.scene) this.interludes.end(model.banner.won, this.scene.battle.state.battle);
    this.panels.show(model);
  }

  dispose(): void {
    this.stopListening?.();
    this.interludes.dispose();
    this.viewport.dispose();
    this.element.remove();
  }

  /** Draws the battle this way from now on; it goes on as it was, seen from the same spot. */
  wear(look: BoardLook): void {
    if (look === this.look) return;
    this.look = look;
    this.blows.drawIn(look.squares);
    this.viewport.restage(look.stage);
    if (this.scene) this.dress(this.scene);
    this.element.setAttribute("data-state", "loading");
    this.panels.redrawFighters();
  }

  /** One frame: the battle moves on, the board and its lit cells are drawn, and the tags follow their fighters. */
  frame(seconds: number): void {
    const { viewport, scene, interludes } = this;
    viewport.tick(seconds);
    if (!scene) return;
    const { battle } = scene;
    // The battle waits until its opening is over, or guards would walk by unseen under it, and while its end is being picked, so that nobody falls meanwhile.
    if (!interludes.isOpening && !this.panels.isTrayOpen) battle.frame(seconds);
    battle.lookOverGround(viewport.isHeld(SHOWS_MORE));
    const { shown } = battle;
    interludes.frame(seconds, { stage: viewport.stage, board: shown.board, aspect: viewport.width / viewport.height });
    // While the battle ends, the camera has a way of its own; while it opens too, but then nobody new is looked at, as the battle waits.
    // While a box is drawn it stays too, or the box would slip off those it is drawn round.
    if (!interludes.isEnding && !this.orders.isBoxing) this.eye.frame(seconds, viewport.stage, shown.fighters.filter(({ id }) => battle.selection.has(id)), viewport.pictureUnder(this.panels.overBoard));
    scene.follow?.(shown);
    // The houses open to whoever is picked, or, once the battle is over, to the last to fall.
    this.floors.openTo(interludes.isEnding ? interludes.fallenLast(battle.state.battle) : shown.fighters.filter(({ id }) => battle.followed.has(id)), shown);
    this.drawBoard(scene, shown);
    this.drawPointed(scene, shown);
    this.drawBlows(seconds, shown);
    viewport.stage.render();
    const readiness = viewport.stage.isReady ? "ready" : "loading";
    if (this.element.getAttribute("data-state") !== readiness) this.element.setAttribute("data-state", readiness);
    this.element.toggleAttribute("data-expecting", viewport.stage.isExpecting);
  }

  private drawBoard({ battle, props }: TacticsScene, shown: BattleState): void {
    const { look, viewport } = this;
    viewport.stage.draw({
      state: look.boardAs ? { ...shown, board: look.boardAs(shown.board) } : shown,
      active: battle.active,
      atRest: battle.atRest,
      bound: battle.bound,
      lastSeen: battle.lastSeenAt,
      looksInside: viewport.isHeld(SHOWS_MORE) || this.interludes.isEnding,
      storeys: this.floors.inView,
      props,
      things: propsOfThings(battle.state.battle),
      sideIndex: (sideId) => battle.sideIndex(sideId),
      figureOf: (fighter) => this.figures?.of(fighter) ?? null,
    });
  }

  /** Draws what comes of where the player points: the mouse's cursor, whoever stands there lit up, the cells a click has to do with, and what is said over fighters and over where they are to go. */
  private drawPointed({ battle, space }: TacticsScene, { fighters }: BattleState): void {
    const { viewport, floors: { inView } } = this;
    battle.considers(this.orders.considered);
    const { highlights, pointedFighter, isAtThing } = battle;
    viewport.canvas.toggleAttribute("data-on-thing", isAtThing);
    // What a click there does, which the mouse's cursor tells.
    for (const does of ["walk", "strike", "shoot"] as const) viewport.canvas.toggleAttribute(`data-would-${does}`, highlights.pointed?.does === does);
    viewport.lightUp(pointedFighter?.id ?? null, pointedFighter ? sideLight(battle.sideIndex(pointedFighter.sideId)) : "");
    viewport.stage.drawCells(space, highlights);
    const tags = battleTags(battle, inView);
    viewport.placeTags(tags.fighters, tags);
    viewport.placeMarks(fighters.filter((fighter) => battle.active.has(fighter.id) && !tags.fighters.includes(fighter)));
    viewport.placeSigns(battleSigns(battle, inView), this.panels.overBoard);
  }

  /** Draws what the last blows came to, beside whoever they were struck at. */
  private drawBlows(seconds: number, { fighters }: BattleState): void {
    const { stage, width, height } = this.viewport;
    this.blows.frame(seconds, {
      stage,
      width,
      height,
      fighters,
      clear: () => this.viewport.pictureUnder(this.panels.overBoard).clear(),
      spillsOf: (fighter) => spillageOf(this.figures?.of(fighter) ?? null),
    });
  }

  private hear(event: TacticalSessionEvent): void {
    this.stage.announce(event);
    this.blows.hear(event);
    if (this.scene) this.interludes.hear(event, this.scene.battle.state.battle);
  }

  /** Works out what everybody is drawn as in this look, and has the stage make them all ready. */
  private dress(scene: TacticsScene): void {
    this.figures = new BattleFigures(scene, this.look);
    this.stage.expect(this.figures.all);
  }

  private fighterBy(fighterId: BattleFighterId): BattleFighter | undefined {
    return this.scene?.battle.state.battle.fighters.find(({ id }) => id === fighterId);
  }

  private portraitOf(fighterId: BattleFighterId): string | null {
    const fighter = this.fighterBy(fighterId);
    return (fighter && this.figures?.portraitOf(fighter)) ?? null;
  }

  private goTo(fighterId: BattleFighterId): void {
    const fighter = this.fighterBy(fighterId);
    if (!fighter) return;
    this.eye.goTo(fighter);
    this.floors.goTo(fighter);
  }

  private readonly emit = (intent: TacticalIntent): void => {
    this.panels.tell(null);
    this.scene?.battle.handle(intent);
    if (intent.type === "chooseFighter") this.floors.followAnew();
  };
}
