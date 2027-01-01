import type { BattlePicture, FighterShown } from "../../../application/view/battle/battlePicture";
import type { BattleMoment, BattleToShow } from "../../../application/view/battle/battleToShow";
import type { BoardCells } from "../../../application/view/battle/boardPicture";
import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { TacticalView } from "../../../application/view/battle/tacticalView";
import type { TacticalViewModel } from "../../../application/view/battle/tacticalViewModel";
import type { PartDefinition } from "../../../domain/model/look";
import type { PropLook } from "../../../domain/model/scenery";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import { SHOWS_MORE } from "../../ui/heldKeys";
import type { Child, Piece } from "../../ui/piece";
import { box, drawing } from "../../ui/pieces";
import { Place } from "../../ui/place";
import type { Surface } from "../../ui/surface";
import type { BoardDrawnWith } from "../battleViewport";
import { BattleViewport } from "../battleViewport";
import type { BlowDrawings } from "../blows/blowDrawings";
import { BlowMarks } from "../blows/blowMarks";
import { PauseAtHit } from "../blows/pauseAtHit";
import type { BoardLook } from "../boardLook";
import type { GridStage } from "../boardStage";
import type { EndingScript } from "../ending/battleEnding";
import { EyeOnChosen } from "../eyeOnChosen";
import { spillageOf } from "../fighterFigure";
import { SIDE_LIGHTS } from "../footLight";
import type { OpeningScript } from "../opening/battleOpening";
import { stylePicker } from "../stylePicker";
import { BattleFigures } from "./battleFigures";
import { BattlePanels } from "./battlePanels";
import { battleSigns, battleTags } from "./battleTags";
import type { CardOf } from "./fighterDetails";
import { BoardOrders } from "./screen/boardOrders";
import { Floors } from "./screen/floors";
import { Interludes } from "./screen/interludes";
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

/** What a battle is seen in and drawn by. */
export interface BattleDrawnWith extends BoardDrawnWith {
  /** Draws what blows come to. */
  readonly blows: BlowDrawings;
}

/**
 * The turn-based battle's screen: the 3D board filling the window, and over it the panels and what plays
 * between the battle's moments, such as its opening and its ending, which the panels wait for. What each of these
 * shows, how each fighter looks, which floor of the houses is seen and what the mouse and the keys ask for are pieces
 * of their own; this one draws the board, frame by frame.
 */
export class TacticsScreen implements TacticalView {
  private readonly surface: Surface;
  private readonly viewport: BattleViewport<GridStage>;
  private readonly panels: BattlePanels;
  /** What lies over the board besides the screen's own panels, and where that is. */
  private besides: (place: Place) => Child = () => null;
  private readonly besidesPlace = new Place();
  /** What picks how the battle is drawn, where the player may; and whatever has nothing to do with this battle, such as the options of the whole game. */
  private picker: () => Child = () => null;
  private options: readonly Child[] = [];
  private readonly interludes: Interludes;
  private readonly floors = new Floors();
  private readonly orders: BoardOrders;
  private readonly eye = new EyeOnChosen();
  private readonly blowsSheet: Piece;
  private readonly blows: BlowMarks;
  private readonly pause = new PauseAtHit();
  private look: BoardLook;
  private scene: TacticsScene | null = null;
  private figures: BattleFigures | null = null;
  private stopListening: Unsubscribe | null = null;
  /** How far the battle is, once it is told, and its picture. */
  private phase: string | null = null;
  private state: { readonly isReady: boolean; readonly isExpecting: boolean } = { isReady: false, isExpecting: false };
  /** Whether something else is shown while the battle is made ready. */
  private isUnseen = false;
  private isLeft = false;

  constructor(surface: Surface, { blows, ...board }: BattleDrawnWith, look: BoardLook) {
    const { emit, floors, showAll: changed } = this;
    this.surface = surface;
    this.look = look;
    this.blowsSheet = drawing(blows.sheet);
    this.blows = new BlowMarks(blows);
    this.blows.drawIn(look.squares);
    const viewport = this.viewport = new BattleViewport(board, look.stage);
    const interludes = this.interludes = new Interludes(changed);
    this.panels = new BattlePanels({
      emit,
      goTo: (fighterId) => this.goTo(fighterId),
      pointAt: (fighterId) => this.orders.pointAtPortrait(fighterId),
      portraitOf: (fighterId) => this.portraitOf(fighterId),
      weaponIconOf: (weaponId) => this.look.weaponIconOf?.(weaponId) ?? null,
      isEndTold: () => interludes.isEnding,
      leave: (intent) => interludes.leave(() => emit(intent)),
      changed,
    });
    const { details } = this.panels;
    this.orders = new BoardOrders({ viewport, battle: () => this.scene?.battle.picture ?? null, interludes, floors, closeDetails: () => details.close(), emit });
    viewport.attach(this.orders);
    this.showAll();
  }

  /** The board as drawn now. */
  get stage(): GridStage {
    return this.viewport.stage;
  }

  /** Lets the player choose how the battle is drawn, among these looks from now on, where there is more than one: the one of the same name as the last is worn at once. `remember` keeps the choice. */
  offerLooks(looks: readonly BoardLook[], remember: (id: string) => void): void {
    const wear = (id: string) => {
      const look = looks.find((each) => each.id === id);
      if (look) this.wear(look);
    };
    const choose = (id: string) => {
      wear(id);
      remember(id);
    };
    wear(this.look.id);
    this.picker = () => (looks.length > 1 ? stylePicker(looks, this.look.id, choose) : null);
    this.showAll();
  }

  /** Lays something of the page's own over the board, such as the choices of the trial battle: the view keeps clear of its place as of the screen's own panels. */
  layBesides(besides: (place: Place) => Child): void {
    this.besides = besides;
    this.showAll();
  }

  /** Opens the battle with a splash and a flight over the board, and each fight in it with a sign; without this, they start at once. It does so as this resolves, if given: until then all of it is made ready out of sight, and nothing goes on. */
  openWith(script: OpeningScript, opens?: Promise<void>): void {
    this.showUnseen(opens !== undefined);
    if (!opens) return this.interludes.openWith(script);
    void opens.then(() => {
      if (this.isLeft) return;
      this.showUnseen(false);
      this.interludes.openWith(script);
      this.viewport.focus();
    });
  }

  /** Ends the battle with a splash over its last fall; without this, its banner shows at once. */
  endWith(script: EndingScript): void {
    this.interludes.endWith(script);
  }

  /** Puts options that have nothing to do with this battle, such as those of the whole game, in its bar. */
  offerOptions(...options: readonly Child[]): void {
    this.options = options;
    this.showAll();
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
    this.viewport.focus();
  }

  show(model: TacticalViewModel): void {
    this.phase = model.phase;
    if (model.banner && this.scene) this.interludes.end(model.banner.won);
    this.panels.hear(model);
  }

  dispose(): void {
    this.isLeft = true;
    this.stopListening?.();
    this.interludes.dispose();
    this.viewport.dispose();
    this.surface.remove();
  }

  /** Draws the battle this way from now on; it goes on as it was, seen from the same spot. */
  wear(look: BoardLook): void {
    if (look === this.look) return;
    this.look = look;
    this.blows.drawIn(look.squares);
    this.viewport.restage(look.stage);
    if (this.scene) this.dress(this.scene);
    this.state = { ...this.state, isReady: false };
    this.panels.details.redraw();
    this.showAll();
  }

  /** One frame: the battle moves on, the board and its lit cells are drawn, and the tags follow their fighters. */
  frame(seconds: number): void {
    const { viewport, scene, interludes } = this;
    viewport.tick(seconds);
    if (!scene) return;
    if (this.isUnseen) return this.makeReady(scene);
    const { battle } = scene;
    // The battle waits until its opening is over, or guards would walk by unseen under it, and while its end is being picked, so that nobody falls meanwhile.
    const stoodStill = this.pause.take(seconds);
    if (!interludes.isOpening && !this.panels.isTrayOpen) battle.goOn(seconds - stoodStill);
    battle.lookOverGround(viewport.isHeld(SHOWS_MORE));
    const { picture } = battle;
    interludes.frame(seconds, { stage: viewport.stage, board: picture.board, aspect: viewport.width / viewport.height });
    // While the battle ends, the camera has a way of its own; while it opens too, but then nobody new is looked at, as the battle waits.
    // While a box is drawn it stays too, or the box would slip off those it is drawn round.
    if (!interludes.isEnding && !this.orders.isBoxing) this.eye.frame(seconds, viewport.stage, picture.fighters.filter(({ id }) => picture.lookedAt.has(id)), viewport.pictureUnder(this.overBoard));
    scene.follow?.();
    // The houses open to whoever is picked, or, once the battle is over, to the last to fall.
    this.floors.openTo(interludes.isEnding ? interludes.fallenLast : picture.fighters.filter(({ id }) => picture.followed.has(id)), picture);
    this.drawBoard(scene, picture, stoodStill);
    this.drawPointed(scene, picture);
    this.drawBlows(seconds, picture);
    viewport.stage.render();
    const { isReady, isExpecting } = viewport.stage;
    if (isReady === this.state.isReady && isExpecting === this.state.isExpecting) return;
    this.state = { isReady, isExpecting };
    this.showAll();
  }

  /** Shows the battle with all that lies over it as that is to be now. */
  private readonly showAll = (): void => {
    const { viewport, panels, interludes, phase, isUnseen, state: { isReady, isExpecting } } = this;
    this.surface.show(
      box(
        {
          name: "battle-screen tactics in-kit",
          marks: { testid: "hex-battle", state: isReady ? "ready" : "loading", ...(phase !== null && { phase }), ...interludes.stages, ...(isExpecting && { expecting: "" }), ...(isUnseen && { unseen: "" }), ...(panels.details.isOpen && { details: "" }) },
        },
        viewport.piece,
        this.blowsSheet,
        ...panels.pieces({ look: this.picker(), options: this.options, storeys: this.floors.picker, sign: interludes.note }),
        viewport.frameRate,
        ...interludes.pieces,
      ),
      this.besides(this.besidesPlace),
    );
  };

  private get overBoard(): readonly Place[] {
    return [...this.panels.overBoard, this.besidesPlace];
  }

  private showUnseen(isUnseen: boolean): void {
    this.isUnseen = isUnseen;
    this.showAll();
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

  private drawBoard({ battle, props }: TacticsScene, picture: BattlePicture, stoodStill = 0): void {
    const { look, viewport } = this;
    viewport.stage.draw({
      field: look.boardAs ? { ...picture, board: look.boardAs(picture.board) } : picture,
      isUnseen: this.isUnseen,
      stoodStill,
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
    viewport.mark("on-thing", pointed.isThing);
    // What a click there does, which the mouse's cursor tells.
    for (const does of ["walk", "strike", "shoot"] as const) viewport.mark(`would-${does}`, highlights.pointed?.does === does || (does === "strike" && pointed.isBarrier));
    viewport.lightUp(fighter?.id ?? null, fighter ? SIDE_LIGHTS[fighter.side] : "");
    viewport.stage.drawCells(space, highlights);
    const tags = battleTags(picture, pointed, { inView, emit: this.emit });
    viewport.placeTags(tags.fighters, tags);
    viewport.placeMarks(picture.fighters.filter((each) => picture.active.has(each.id) && !tags.fighters.includes(each)));
    viewport.placeSigns(battleSigns(picture, pointed, inView), this.overBoard);
  }

  /** Draws what the last blows came to, beside whoever they were struck at. */
  private drawBlows(seconds: number, { fighters }: BattlePicture): void {
    const { stage, width, height } = this.viewport;
    this.blows.frame(seconds, {
      stage,
      width,
      height,
      fighters,
      clear: () => this.viewport.pictureUnder(this.overBoard).clear(),
      spillsOf: (fighter) => spillageOf(this.figures?.of(fighter) ?? null),
    });
  }

  private hear(event: BattleMoment): void {
    this.stage.announce(event);
    this.blows.hear(event);
    this.pause.hear(event);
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
