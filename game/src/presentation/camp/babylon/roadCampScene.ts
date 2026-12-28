import { Scene } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import { el } from "../../dom/elements";
import type { CampListener } from "../campMoments";
import { buildingOf } from "../campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, Prompter, SceneBuilding, SheetMaker } from "../campScene";
import type { FramePace } from "../framePace";
import type { CampLook } from "../road/campLook";
import { COMING_IN } from "../road/campView";
import type { Room } from "../road/missionBoard";
import { layRoad } from "../road/roadPlan";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import type { CampDrawingMaker } from "./campDrawing";
import { CampStage } from "./campStage";
import { Curtain } from "./curtain";
import { Overlay } from "./overlay";
import { BoardVisit } from "./view/boardVisit";
import { CampButtons } from "./view/campButtons";
import { Following } from "./view/following";
import { NailedMissions } from "./view/nailedMissions";
import { Pickables } from "./view/pickables";
import { partOf } from "./view/pictureParts";
import { RelicButtons } from "./view/relicButtons";
import { Steering } from "./view/steering";

/** Makes the engine that draws on the canvas: WebGL in the browser. */
export type CampEngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** What the camp, and every view before the gate, is drawn with. */
export interface CampDrawnWith {
  readonly makeEngine: CampEngineFactory;
  readonly readModel: ReadModel;
  readonly drawn: CampDrawingMaker;
  /** Whether the player would rather see nothing move that needn't. */
  readonly still: () => boolean;
  /** How far everything moves on between two frames. */
  readonly pace: FramePace;
}

const MS = 1000;

/**
 * The camp in 3D: the band gathered in front, and beyond the bridge the road climbing past the buildings to the gate
 * of Hell. The player drags the ground along to move, goes up to what they point at with the wheel, looks round with the
 * right button, and picks whatever stands there by buttons laid over the picture, so the camp also works with a keyboard
 * and a screen reader.
 */
export function roadCampScene(drawnWith: CampDrawnWith): CampSceneMaker {
  return (...asked) => new RoadCampScene(drawnWith, ...asked);
}

/** Puts the view together: the stage that the camp stands on, frame by frame, and round it what each has a job of its own, the buttons over it, the player's steering and the walk to the missions' board. */
class RoadCampScene implements CampScene {
  readonly element: HTMLElement;
  /** Has the viewer walk up to the missions. */
  readonly board: BoardVisit;
  readonly prompter: Prompter = {
    thingsToDo: (id) => this.stage?.thingsToDo(id) ?? [],
    ask: (id, what) => {
      const { stage, model } = this;
      if (!stage || !model || !stage.ask(id, what)) return false;
      this.show(model);
      this.following.goAlong(stage, id);
      return true;
    },
  };
  private readonly look: CampLook;
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private readonly resize = new ResizeObserver(() => this.fit());
  private readonly pickables: Pickables;
  private readonly buttons: CampButtons;
  private readonly relicButtons: RelicButtons;
  private readonly steering: Steering;
  private readonly following = new Following();
  private readonly missions: NailedMissions;
  private readonly makeStage: (plan: RoadPlan) => CampStage;
  private readonly still: () => boolean;
  private readonly pace: FramePace;
  private readonly hear: CampListener;
  private stage: CampStage | null = null;
  private stageKey = "";
  private model: CampSceneModel | null = null;
  /** Whether the player has seen the camp since they last came to it: only then does anybody walk. */
  private isLookedAt = false;
  /** Whether everything that can be picked is lit up, as the player asks for it with a key held. */
  private isAllLit = false;
  /** Whether anything has moved since the buttons were laid over it. */
  private stale = true;
  private last = performance.now();

  constructor({ makeEngine, readModel, drawn, still, pace }: CampDrawnWith, { look }: CampSetting, pick: (target: CampTarget | null) => void, sheets: SheetMaker, whereabouts: Whereabouts, hear: CampListener, room: () => Room) {
    this.look = look;
    this.still = still;
    this.pace = pace;
    this.hear = hear;
    // Whatever can be picked lies over the picture, so a click on the picture itself is one beside all of it.
    const canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" }, onClick: () => pick(null) });
    const layer = el("div", { className: "camp-overlay" });
    this.element = el("div", { className: "camp-scene road", attrs: { "data-testid": "camp-scene", "data-scene": "camp", "data-state": "loading" } }, canvas, layer);
    this.engine = makeEngine(canvas);
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.curtain = new Curtain(this.element, "Setting up camp…");
    const library = new ModelLibrary(this.scene, readModel);
    const moved = () => {
      this.stale = true;
    };
    this.makeStage = (plan) => new CampStage(this.scene, plan, look, library, drawn, whereabouts, {
      changed: moved,
      rested: () => {
        if (this.model) this.show(this.model);
      },
      hear,
      clear: () => partOf(this.element, room()),
      still,
    });
    const stage = () => this.stage;
    this.overlay = new Overlay(layer);
    this.pickables = new Pickables(this.overlay, {
      pick: (target) => {
        pick(target);
        const building = buildingOf(target);
        if (building !== null) this.visit(building);
      },
      selected: () => this.model?.selected ?? null,
      isVisited: (target) => this.stage?.isVisited(target) ?? false,
      ring: (picked) => this.stage?.ring(picked),
      // Whoever is pointed at may hold themselves otherwise than when they were covered last.
      pointedElsewhere: moved,
    });
    this.relicButtons = new RelicButtons(this.overlay, this.pickables);
    this.buttons = new CampButtons(look, this.overlay, this.pickables, {
      toCemetery: () => {
        this.leaveOff();
        this.stage?.camera.seeGraves();
      },
      toCamp: () => {
        this.leaveOff();
        this.stage?.camera.goTo(COMING_IN);
      },
    });
    this.missions = new NailedMissions(sheets, (strip) => this.stage?.sheets?.nail(strip), () => !this.engine.isDisposed);
    this.board = new BoardVisit({
      view: this.element,
      gathering: look.gathering,
      stage,
      missions: () => this.model?.missions.length ?? 0,
      isSeen: () => !this.curtain.isClosed,
      setsOff: () => this.leaveOff(),
      steersOver: (element) => this.steering.steerOver(element),
    });
    this.steering = new Steering({
      view: this.element,
      stage,
      pointed: () => this.pickables.pointed,
      isUpClose: () => this.board.isReading,
      steered: () => {
        this.following.leaveOff();
        this.board.steeredAway();
      },
      hear,
    });
    this.resize.observe(this.element);
    this.setShown(true);
  }

  show(model: CampSceneModel): void {
    this.model = model;
    const stage = this.stageFor(model.buildings);
    stage.build(model.buildings);
    const bound = stage.settle(model, this.isLookedAt && !this.still());
    const graves = stage.bury();
    this.buttons.show(model, stage, graves);
    if (stage.sheets) this.missions.show(this.stageKey, model.missions);
    this.pickables.mark();
    if (model.selected === null) stage.onlooker.leave();
    this.following.belong(stage, model.selected, new Map([...bound, ...graves.map(({ id, ground }) => [id, ground] as const)]), [...stage.places, ...graves]);
    this.stale = true;
    this.sayState();
  }

  setShown(shown: boolean): void {
    this.engine.stopRenderLoop();
    if (!shown) {
      this.isLookedAt = false;
      this.board.rest();
      return;
    }
    this.steering.letGoOfKeys();
    this.last = performance.now();
    this.stale = true;
    this.engine.runRenderLoop(() => this.draw());
  }

  dispose(): void {
    this.resize.disconnect();
    this.steering.dispose();
    this.element.remove();
    retireEngine(this.engine, () => this.scene.dispose());
  }

  /** The stage of the camp, the same as long as its buildings are: raising one leaves the rest where they were. */
  private stageFor(buildings: readonly SceneBuilding[]): CampStage {
    const key = buildings.map(({ id }) => id).join();
    if (this.stage && key === this.stageKey) return this.stage;
    this.stageKey = key;
    return this.stage = this.makeStage(layRoad(buildings.map(({ id }) => ({ id, heals: (this.look.lifeAt(id).beds?.length ?? 0) > 0 }))));
  }

  private draw(): void {
    const now = performance.now();
    const passed = (now - this.last) / MS;
    this.last = now;
    const stage = this.stage;
    if (!stage) return;
    this.lightAll(this.steering.asksForMore);
    for (const seconds of this.pace(passed)) this.moveOn(stage, seconds);
    const wasClosed = this.curtain.isClosed;
    this.curtain.draw({ loading: this.loading, isReady: () => stage.isReady(), draw: () => stage.draw() }, passed);
    if (wasClosed && !this.curtain.isClosed) this.hear({ type: "opened" });
    // Where things are on the screen is known only once they have been drawn.
    if (!this.curtain.isClosed && this.stale) this.layButtons(stage);
    this.isLookedAt = !this.curtain.isClosed;
    this.board.laySheets(stage);
    this.sayState();
  }

  private lightAll(isLit: boolean): void {
    if (this.isAllLit === isLit) return;
    this.isAllLit = isLit;
    this.overlay.lightAll(isLit);
    // Everybody may hold themselves otherwise than when they were covered last.
    this.stale = true;
  }

  private moveOn(stage: CampStage, seconds: number): void {
    this.board.lead(stage);
    this.steering.goByKeys(seconds);
    if (stage.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight(), !this.curtain.isClosed)) this.stale = true;
    const { walkers } = stage;
    this.buttons.goWith(walkers);
    if (walkers.length === 0) return;
    this.following.goWith(stage, walkers);
    this.pickables.ring();
    this.stale = true;
  }

  /** The plates go over their buildings' tops, and what covers things over them, once those are known. */
  private layButtons(stage: CampStage): void {
    // Whoever isn't drawn yet can't be covered before they are.
    this.stale = stage.band.loading;
    this.buttons.hangPlates(stage);
    this.relicButtons.show(stage);
    this.pickables.cover(stage);
    this.overlay.arrange(stage.camera.camera, this.element.clientWidth, this.element.clientHeight);
  }

  private fit(): void {
    // Put away, it has no size, and keeps the one it had.
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.stale = true;
  }

  /** Has the viewer come up to a building, now that its card is laid out beside it. */
  private visit(id: string): void {
    this.leaveOff();
    this.stage?.onlooker.visit(id);
  }

  /** The player goes elsewhere: the viewer neither goes with anybody any more nor up to anything. */
  private leaveOff(): void {
    this.following.leaveOff();
    this.steering.forgetGoal();
  }

  private get loading(): boolean {
    return this.missions.loading || (this.stage?.loading ?? true);
  }

  /** `building`: all of the camp is there, and the player watches something of it go up or come down. */
  private sayState(): void {
    const state = this.curtain.isClosed || this.loading ? "loading" : this.stage?.sites.busy ? "building" : "ready";
    if (this.element.dataset["state"] !== state) this.element.dataset["state"] = state;
  }
}
