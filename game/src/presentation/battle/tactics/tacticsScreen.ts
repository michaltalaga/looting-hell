import type { BattlePicture, FighterShown } from "../../../application/view/battle/battlePicture";
import type { BattleMoment, BattleToShow } from "../../../application/view/battle/battleToShow";
import type { BoardCells } from "../../../application/view/battle/boardPicture";
import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { TacticalView } from "../../../application/view/battle/tacticalView";
import type { TacticalViewModel } from "../../../application/view/battle/tacticalViewModel";
import type { PartDefinition } from "../../../domain/model/look";
import type { PropLook } from "../../../domain/model/scenery";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import { SHOWS_MORE } from "../../dom/cameraKeys";
import { el } from "../../dom/elements";
import type { EngineCanvasMaker } from "../../engine/engineCanvas";
import { BattleViewport } from "../battleViewport";
import { BlowMarks } from "../blows/blowMarks";
import type { BoardLook } from "../boardLook";
import type { GridStage } from "../boardStage";
import type { EndingScript } from "../ending/battleEnding";
import { EyeOnChosen } from "../eyeOnChosen";
import { spillageOf } from "../fighterFigure";
import { SIDE_LIGHTS } from "../footLight";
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
  readonly battle: BattleToShow;
  readonly space: BoardCells;
  readonly props: readonly PropLook[];
  readonly parts: readonly PartDefinition[];
  /** Whoever follows the battle frame by frame, once it has gone on, such as its footsteps. */
  readonly follow?: () => void;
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
  /** Whether something else is shown while the battle is made ready. */
  private isUnseen = false;
  private isLeft = false;

  constructor(root: HTMLElement, drawOn: EngineCanvasMaker, look: BoardLook) {
    const { emit, floors } = this;
    this.look = look;
    this.blows.drawIn(look.squares);
    const viewport = this.viewport = new BattleViewport(drawOn, look.stage, root.ownerDocument);
    this.element = el("div", { className: "battle-screen tactics in-kit", attrs: { "data-state": "loading", "data-testid": "hex-battle" } });
    const interludes = this.interludes = new Interludes(this.element);
    this.panels = new Panels({
      emit,
      goTo: (fighterId) => this.goTo(fighterId),
      pointAt: (fighterId) => this.orders.pointAtPortrait(fighterId),
      portraitOf: (fighterId) => this.portraitOf(fighterId),
      weaponIconOf: (weaponId) => this.look.weaponIconOf?.(weaponId) ?? null,
      detailsOpened: (isOpen) => this.element.toggleAttribute("data-details", isOpen),
      isEndTold: () => interludes.isEnding,
      leave: (intent) => interludes.leave(() => emit(intent)),
    });
    const { slots, portraits, details } = this.panels;
    this.orders = new BoardOrders({ viewport, battle: () => this.scene?.battle.picture ?? null, interludes, floors, closeDetails: () => details.close(), emit });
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

  /** Opens the battle with a splash and a flight over the board, and each fight in it with a sign; without this, they start at once. It does so as this resolves, if given: until then all of it is made ready out of sight, and nothing goes on. */
  openWith(script: OpeningScript, opens?: Promise<void>): void {
    this.showUnseen(opens !== undefined);
    if (!opens) return this.interludes.openWith(script);
    void opens.then(() => {
      if (this.isLeft) return;
      this.showUnseen(false);
      this.interludes.openWith(script);
      this.viewport.canvas.focus();
    });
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
    if (model.banner && this.scene) this.interludes.end(model.banner.won);
    this.panels.show(model);
  }

  dispose(): void {
    this.isLeft = true;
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
    if (this.isUnseen) return this.makeReady(scene);
    const { battle } = scene;
    // The battle waits until its opening is over, or guards would walk by unseen under it, and while its end is being picked, so that nobody falls meanwhile.
    if (!interludes.isOpening && !this.panels.isTrayOpen) battle.goOn(seconds);
    battle.lookOverGround(viewport.isHeld(SHOWS_MORE));
    const { picture } = battle;
    interludes.frame(seconds, { stage: viewport.stage, board: picture.board, aspect: viewport.width / viewport.height });
    // While the battle ends, the camera has a way of its own; while it opens too, but then nobody new is looked at, as the battle waits.
    // While a box is drawn it stays too, or the box would slip off those it is drawn round.
    if (!interludes.isEnding && !this.orders.isBoxing) this.eye.frame(seconds, viewport.stage, picture.fighters.filter(({ id }) => picture.lookedAt.has(id)), viewport.pictureUnder(this.panels.overBoard));
    scene.follow?.();
    // The houses open to whoever is picked, or, once the battle is over, to the last to fall.
    this.floors.openTo(interludes.isEnding ? interludes.fallenLast : picture.fighters.filter(({ id }) => picture.followed.has(id)), picture);
    this.drawBoard(scene, picture);
    this.drawPointed(scene, picture);
    this.drawBlows(seconds, picture);
    viewport.stage.render();
    const readiness = viewport.stage.isReady ? "ready" : "loading";
    if (this.element.getAttribute("data-state") !== readiness) this.element.setAttribute("data-state", readiness);
    this.element.toggleAttribute("data-expecting", viewport.stage.isExpecting);
  }

  private showUnseen(isUnseen: boolean): void {
    this.isUnseen = isUnseen;
    this.element.toggleAttribute("data-unseen", isUnseen);
    // Keys are heard on the whole page, and mean what is seen there.
    this.viewport.attach(isUnseen ? null : this.orders);
  }

  /** One frame of a battle nobody sees yet: it is drawn as it begins until all of it is there, everybody who may come into sight with it. */
  private makeReady(scene: TacticsScene): void {
    const { stage } = this.viewport;
    if (stage.isReady && !stage.isExpecting) return;
    this.drawBoard(scene, scene.battle.picture);
    stage.drawCells(scene.space, scene.battle.pointAt(null).highlights);
    stage.render();
  }

  private drawBoard({ battle, props }: TacticsScene, picture: BattlePicture): void {
    const { look, viewport } = this;
    viewport.stage.draw({
      field: look.boardAs ? { ...picture, board: look.boardAs(picture.board) } : picture,
      isUnseen: this.isUnseen,
      looksInside: viewport.isHeld(SHOWS_MORE) || this.interludes.isEnding,
      storeys: this.floors.inView,
      props,
      things: battle.cast.things,
      figureOf: (fighter) => this.figures?.of(fighter) ?? null,
    });
  }

  /** Draws what comes of where the player points: the mouse's cursor, whoever stands there lit up, the cells a click has to do with, and what is said over fighters and over where they are to go. */
  private drawPointed({ battle, space }: TacticsScene, picture: BattlePicture): void {
    const { viewport, floors: { inView } } = this;
    const pointed = battle.pointAt(this.orders.considered);
    const { highlights, fighter } = pointed;
    viewport.canvas.toggleAttribute("data-on-thing", pointed.isThing);
    // What a click there does, which the mouse's cursor tells.
    for (const does of ["walk", "strike", "shoot"] as const) viewport.canvas.toggleAttribute(`data-would-${does}`, highlights.pointed?.does === does);
    viewport.lightUp(fighter?.id ?? null, fighter ? SIDE_LIGHTS[fighter.side] : "");
    viewport.stage.drawCells(space, highlights);
    const tags = battleTags(picture, pointed, inView);
    viewport.placeTags(tags.fighters, tags);
    viewport.placeMarks(picture.fighters.filter((each) => picture.active.has(each.id) && !tags.fighters.includes(each)));
    viewport.placeSigns(battleSigns(picture, pointed, inView), this.panels.overBoard);
  }

  /** Draws what the last blows came to, beside whoever they were struck at. */
  private drawBlows(seconds: number, { fighters }: BattlePicture): void {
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

  private hear(event: BattleMoment): void {
    this.stage.announce(event);
    this.blows.hear(event);
    if (this.scene) this.interludes.hear(event);
  }

  /** Works out what everybody is drawn as in this look, and has the stage make them all ready. */
  private dress(scene: TacticsScene): void {
    this.figures = new BattleFigures(scene.parts, this.look);
    this.stage.expect(this.figures.all(scene.battle.cast.fighters));
  }

  private fighterBy(fighterId: string): FighterShown | undefined {
    return this.scene?.battle.picture.fighters.find(({ id }) => id === fighterId);
  }

  private portraitOf(fighterId: string): string | null {
    const fighter = this.fighterBy(fighterId);
    return (fighter && this.figures?.portraitOf(fighter)) ?? null;
  }

  private goTo(fighterId: string): void {
    const fighter = this.fighterBy(fighterId);
    if (!fighter) return;
    this.eye.goTo(fighter);
    this.floors.goTo(fighter);
  }

  private readonly emit = (intent: TacticalIntent): void => {
    this.scene?.battle.handle(intent);
    if (intent.type === "chooseFighter") this.floors.followAnew();
  };
}
