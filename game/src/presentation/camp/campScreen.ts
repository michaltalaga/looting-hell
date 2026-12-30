import type { Emit } from "../../application/view/intent";
import type { MapScreenModel } from "../../application/view/mapScreenModel";
import type { ActionModel, BoardScreenModel, CampScreenModel, RosterRowModel } from "../../application/view/viewModel";
import type { RandomSource } from "../../domain/ports/randomSource";
import type { MissionBoardView } from "../board/missionBoardView";
import type { HellMapView } from "../map/hellMapView";
import { Changes } from "../ui/changes";
import type { Child, Piece, PieceOf } from "../ui/piece";
import { actionButton, box, icon, live, paragraph, section } from "../ui/pieces";
import { Place } from "../ui/place";
import type { Keyboard } from "../ui/surface";
import { BoardReading } from "./boardReading";
import { campCard, picturedCards } from "./campCards";
import "./camp.css";
import type { CampListener } from "./campMoments";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneFighter } from "./campScene";
import { behind, isSameTarget } from "./campScene";
import type { CampStyles, StandIns } from "./campStyles";
import { cardSlot } from "./cardSlot";
import { Hiring } from "./hiring";
import { pictureOfRelic } from "./pictured";
import { CardsAhead } from "./pictures/cardsAhead";
import type { Leisure } from "./pictures/leisure";
import { PromptFold } from "./promptFold";
import type { Villager } from "./road/campLook";
import type { Room } from "./road/missionBoard";
import type { SeenBandMemory } from "./road/seenBand";
import { NOTHING_SEEN } from "./road/seenBand";
import { Whereabouts } from "./road/whereabouts";
import { SmallTalk } from "./smallTalk";
import { StatusFold } from "./statusFold";
import type { SteeringHint } from "./steeringHint";
import type { FighterTypeEditor } from "./typeEditor";
import { villagerTools } from "./villagerTools";

/** What the camp screen is drawn with. */
export interface CampScreenParts {
  /** How the camp is drawn. */
  readonly styles: CampStyles;
  /** Shown in a browser that can't draw the camp in 3D: everything that can be picked there. */
  readonly standIns: StandIns;
  /** Rolls what is only for show, such as what a smith is making. */
  readonly dice: RandomSource;
  /** Tells when nobody would notice that the pictures of its cards are had ready. */
  readonly leisure: Leisure;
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
}

/** What is picked for as long as the missions are read. */
const THE_BOARD: CampTarget = { kind: "missions" };

/** How the ways on from the camp are pictured: the missions nailed up there, and hell behind its gate. */
export interface WaysOnViews {
  readonly missions: MissionBoardView;
  readonly map: HellMapView;
}

/**
 * The camp between fights, the game's main screen: a scene the player clicks in, with what they pick shown on
 * a card beside it. The ways on, to the missions and to hire, stand in the camp itself, and the missions are read
 * there too. The scene is kept once made, rests while the player is on another screen, and is only told what changed; it
 * is made again when the warband changes, or the game's look.
 */
export class CampScreen {
  private readonly changes = new Changes();
  /** The whole screen, which goes on showing what changes by itself. */
  readonly piece: Piece = live(this.changes.listen, () => this.now(), "camp");
  private readonly parts: CampScreenParts;
  private readonly typeEditor: FighterTypeEditor | undefined;
  private readonly missions: MissionBoardView;
  private readonly reading: BoardReading;
  private readonly map: HellMapView;
  private readonly keyboard: Keyboard;
  private readonly place = new Place();
  private readonly cardPlace = new Place();
  private model: CampScreenModel | null = null;
  private emit: Emit = () => undefined;
  private selected: CampTarget | null = null;
  /** The card of what is picked. */
  private card: PieceOf<"part"> | null = null;
  /** What an admin has for a villager who is picked. */
  private tools: PieceOf<"part"> | null = null;
  /** This warband's camp, once made. */
  private scene: CampScene | null = null;
  /** Whether all of it is there to be looked at. */
  private isOpen = false;
  /** Stands for the scene being made now, so that one no longer wanted by the time it has loaded is dropped. */
  private making: object | null = null;
  /** Whether the stand-in is shown, as this browser draws no 3D. */
  private isStoodIn = false;
  private warband: string | null = null;
  /** Where in this warband's camp the player is, whatever it is drawn in. */
  private whereabouts: Whereabouts;
  private readonly smallTalk = new SmallTalk();
  private readonly statuses = new StatusFold(() => this.draw());
  private readonly prompts = new PromptFold(() => this.draw());
  private readonly hiring = new Hiring((focus) => {
    this.draw();
    this.keyboard.focusOn(focus);
  });
  private readonly ahead: CardsAhead;

  constructor(parts: CampScreenParts, { missions, map }: WaysOnViews, keyboard: Keyboard) {
    this.parts = parts;
    this.keyboard = keyboard;
    this.typeEditor = parts.typeEditor && this.restingUnder(parts.typeEditor);
    this.missions = missions;
    this.whereabouts = new Whereabouts(parts.seen && { seen: parts.seen }, parts.dice.next());
    this.selected = parts.opensOn ?? null;
    this.ahead = new CardsAhead(this.place, parts.leisure, this.changes.tell);
    this.reading = new BoardReading(missions, { screen: this.place, standing: () => this.scene?.board, changed: this.changes.tell });
    this.map = map;
  }

  show(model: CampScreenModel, emit: Emit): void {
    this.model = model;
    this.emit = emit;
    this.reading.leave();
    this.map.close();
    this.ensureScene(model);
    this.draw();
    this.haveCardsReady();
  }

  /** The missions, read at the board that stands in the camp: from the camp the player walks up to it. */
  showBoard(board: BoardScreenModel, emit: Emit): void {
    const isNew = !this.reading.isOpen;
    const walks = isNew && this.model !== null && this.place.isThere;
    this.under(board.camp, emit, () => this.reading.lay(board, emit), THE_BOARD);
    if (isNew) this.reading.comeUp(walks);
  }

  /** The map of hell, spread out over the camp. */
  showMap(map: MapScreenModel, emit: Emit): void {
    this.reading.leave();
    const setting = this.parts.styles.settingFor(map.camp.warbandType);
    this.under(map.camp, emit, () => this.map.spread(map, emit, (name, lootId) => pictureOfRelic(setting, lootId, { name })));
  }

  /** The camp with something laid over it, and no card open. */
  private under(camp: CampScreenModel, emit: Emit, lay: () => void, picked: CampTarget | null = null): void {
    this.model = camp;
    this.emit = emit;
    this.selected = picked;
    this.ahead.stop();
    lay();
    this.ensureScene(camp);
    this.draw();
  }

  /** Puts the camp away while the player is on another screen, to be found as it was. */
  rest(): void {
    this.ahead.stop();
    this.scene?.setShown(false);
  }

  /** Drops the camp as it is drawn, as the game's look has changed: it is made anew when next shown. What lies over it stays before the player. */
  redress(): void {
    this.dropScene();
  }

  dispose(): void {
    this.reading.end();
    this.map.close();
    this.model = null;
    this.dropScene();
    // Back from a battle, the player comes in anew, and sees what has been built and who fell meanwhile.
    this.whereabouts = new Whereabouts(this.whereabouts, this.parts.dice.next());
    // Whoever went comes home before the eyes of a player who saw the battle's end here, but never the camp before it.
    this.whereabouts.seen.band ??= NOTHING_SEEN;
  }

  private dropScene(): void {
    this.ahead.stop();
    this.isOpen = false;
    this.reading.loseBoard();
    this.scene?.dispose();
    this.scene = null;
    // What a villager was saying is gone with it.
    if (this.selected?.kind === "villager") this.selected = null;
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
    // It is on the screen before it is told what to show, as it may measure its place there.
    this.changes.tell();
  }

  private make(setting: CampSetting): void {
    const { styles, standIns, hint } = this.parts;
    const hear: CampListener = (moment) => {
      this.parts.hear?.(moment);
      hint?.hear(moment);
      if (moment.type !== "opened") return;
      this.isOpen = true;
      if (!this.reading.isOpen && !this.map.isOpen) this.haveCardsReady();
    };
    const making = {};
    this.making = making;
    const raise = (makeScene: CampSceneMaker) => {
      if (this.making !== making || !this.model) return;
      this.scene = makeScene(setting, (target) => this.pick(target), (missions) => this.missions.strip(missions), this.whereabouts, hear, () => this.roomBesideCard());
      this.isStoodIn = makeScene === standIns.camp;
      this.making = null;
      this.ensureScene(this.model);
      this.reading.comeUp(false);
      this.draw();
    };
    styles.chosen.camp().then(raise).catch((error: unknown) => {
      console.warn("The camp couldn't be shown in 3D", error);
      raise(standIns.camp);
    });
  }

  /** The part of the view the open card leaves free: beside it, no higher than it, as the gold and the menu lie along the top, or over it where it is as wide as the view. */
  private roomBesideCard(): Room {
    const [view, card] = [this.place.box, this.cardPlace.box];
    const [wide, high] = view ? [view.right - view.left, view.bottom - view.top] : [0, 0];
    if (!view || !card) return { left: 0, top: 0, wide, high };
    const [beside, over] = [card.left - view.left, card.top - view.top];
    return beside * high > wide * over ? { left: 0, top: over, wide: beside, high: high - over } : { left: 0, top: 0, wide, high: over };
  }

  /** Has the pictures ready of whatever card the player may open next, while they look about the camp. */
  private haveCardsReady(): void {
    if (!this.model || !this.isOpen) return;
    const setting = this.parts.styles.settingFor(this.model.warbandType);
    this.ahead.haveReady(setting, picturedCards(this.model, { sheets: this.missions, hiring: this.hiring }));
  }

  /** The board of missions and the gate of hell lead on, anything else shows its card, and a click beside them all closes the one open, or leaves the missions. */
  private pick(target: CampTarget | null): void {
    if (this.reading.isOpen ? !this.reading.isLeftFor(target) : !target && !this.selected) return;
    this.parts.hear?.({ type: "picked" });
    const leads = target && this.model && wayOn(target, this.model);
    if (leads) return this.emit(leads.intent);
    this.reading.goBack();
    this.select(target);
  }

  /** Puts away what is picked: from a relic the player is back at the building it lies in. */
  private putAway(): void {
    this.select(this.selected && behind(this.selected));
  }

  private select(target: CampTarget | null): void {
    this.hiring.leave();
    this.selected = target;
    this.draw();
    this.hearVillager();
  }

  /** Whoever of the villagers is picked has something new to say each time. They are let go once it is said, unless an admin may ask them for more. */
  private hearVillager(): void {
    const { villager, selected } = this;
    const words = villager && this.smallTalk.next(villager, this.model?.talkOfTheCamp[villager.id]);
    if (!words) return;
    this.scene?.speech?.say([{ by: villager.id, words }], () => {
      if (isSameTarget(this.selected, selected) && !this.tools) this.select(null);
    });
  }

  /** The villager who is picked. */
  private get villager(): Villager | null {
    const { selected, model } = this;
    return selected?.kind === "villager" && model ? this.parts.styles.settingFor(model.warbandType).look.villager(selected.id) : null;
  }

  private stepBack(): void {
    if (this.reading.isOpen) this.reading.goBack();
    else if (this.map.isOpen) this.map.goBack();
    else if (this.selected && !this.hiring.stepBack()) this.putAway();
  }

  private draw(): void {
    const { model } = this;
    if (!model) return;
    const { villager } = this;
    const prompter = model.promptsVillagers ? this.scene?.prompter : undefined;
    this.card = this.selected && this.cardOf(this.selected, model);
    this.tools = villager && prompter ? villagerTools(villager.id, this.prompts, prompter) : null;
    if (!this.card && !villager && !this.reading.isOpen) this.selected = null;
    this.scene?.show(sceneModelOf(model, this.selected));
    this.changes.tell();
  }

  private cardOf(selected: CampTarget, model: CampScreenModel): PieceOf<"part"> | null {
    const { missions: sheets, hiring, statuses, typeEditor: editor } = this;
    return campCard(selected, model, this.emit, this.parts.styles.settingFor(model.warbandType), { sheets, hiring, statuses, editor });
  }

  private now(): PieceOf<"part"> {
    const { reading, map, model } = this;
    const screen = section(
      { name: `screen camp${reading.isOpen ? " reading" : ""}${map.isOpen ? " mapped" : ""}`, label: model?.homeName, marks: { testid: "camp-screen", ...(this.ahead.areReady && { cards: "ready" }) } },
      box({ name: "camp-stage" }, this.scene?.piece ?? paragraph({ name: "camp-loading muted" }, "Setting up camp…")),
      box({ name: "camp-hud" }, model && this.leading(model), this.card && cardSlot(this.card, () => this.putAway(), this.cardPlace), this.tools),
      reading.piece,
      map.piece,
    );
    return { ...screen, place: this.place, escape: () => this.stepBack() };
  }

  /** What stands over the camp beside the card: how to look about it, or, where that can't be done, buttons for the ways on. */
  private leading(model: CampScreenModel): Child {
    return this.isStoodIn ? this.waysOn(model) : this.parts.hint?.piece;
  }

  /** Leave for the board of missions and the map of hell, for a player who can't click what stands for them in the camp. */
  private waysOn(model: CampScreenModel): PieceOf<"part"> {
    const leading = (action: ActionModel, name: string) => {
      const button = actionButton(action, this.emit, "onward", { name });
      return { ...button, within: [...button.within, icon("onward")] };
    };
    return box({ name: "camp-ways-on" }, leading(model.toMissions, "camp-to-missions"), model.toMap && leading(model.toMap, "camp-to-hell"));
  }
}

/** Where picking this in the camp leads on to; null for what only has a card. */
function wayOn({ kind }: CampTarget, { toMissions, toMap }: CampScreenModel): ActionModel | null {
  return kind === "missions" ? toMissions : kind === "hell" ? toMap : null;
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
      relics: improvement.relics,
    })),
    band: model.roster.map(sceneFighterOf),
    dead: model.dead.map(sceneFighterOf),
    lastBattle: model.lastBattle,
    missions: model.missions,
    gate: model.toMap && { name: model.gateName, leadsTo: model.toMap.label },
    drolleries: model.drolleries,
    notices: model.notices,
    selected,
  };
}

function sceneFighterOf({ fighterId, recruitId, lastingInjuries, figure, recovering, owed, level, advances, wounds, epitaph }: RosterRowModel): SceneFighter {
  return { id: fighterId, recruitId, lastingInjuries, figure, recovering, owed, level, advances, wounds, epitaph };
}
