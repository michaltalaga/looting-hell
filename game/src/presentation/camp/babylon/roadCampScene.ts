import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, Matrix } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import type { Corners } from "../../dom/board/missionBoardView";
import { el } from "../../dom/elements";
import { isSameTarget } from "../campScene";
import type { CampListener } from "../campMoments";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SheetMaker, SheetsOver, StandingBoard } from "../campScene";
import type { CampLook } from "../road/campLook";
import { CEMETERY_GATE } from "../road/cemetery";
import { listenForDrags } from "../road/dragging";
import { BOARD, readingSpot } from "../road/missionBoard";
import type { Room } from "../road/missionBoard";
import { missionBoardOf } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import type { RoadSpot, Whereabouts } from "../road/whereabouts";
import { layRoad } from "../road/roadPlan";
import type { CampDrawingMaker, Ringed } from "./campDrawing";
import { pointAt } from "./campModels";
import { CampStage } from "./campStage";
import type { FighterPlace, GravePlace } from "./campStage";
import { Curtain } from "./curtain";
import { lookOf, Overlay, seenBy } from "./overlay";
import { COMING_IN } from "./roadCamera";
import type { PicturePart } from "./roadCamera";
import { groundUnderfoot } from "./roadLand";

/** Makes the engine that draws on the canvas: WebGL in the browser. */
export type CampEngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** What the camp, and every view before the gate, is drawn with. */
export interface CampDrawnWith {
  readonly makeEngine: CampEngineFactory;
  readonly readModel: ReadModel;
  readonly drawn: CampDrawingMaker;
  /** Whether the player would rather see nothing move that needn't. */
  readonly still: () => boolean;
}

/** How wide the rings are round what can be picked, in metres. */
const RING = { fighter: 1.15, hire: 1, board: 3.6, building: 6.2, grave: 2.1 } as const;
/** How high over a building's top its plate hangs, in metres. */
const PLATE_ABOVE = 0.35;
/** What a grave covers to the pointer: from this far before its middle, so tall, both in metres, and this share of it wide. */
const GRAVE = { before: 1.1, tall: 1.9, wide: 0.6 } as const;
/** From how far along the road the viewer who asks for the cemetery sees it, in metres. */
const GRAVES_FROM = -23;
/** What a wheel's notch walks up the road, in metres. */
const NOTCH = 4;
/** Frames further apart than this many seconds are drawn as if they weren't. */
const LONGEST_FRAME = 0.1;
const MS = 1000;

/**
 * The camp in 3D: the band gathered in front, and beyond the bridge the road climbing past the buildings to the gate
 * of Hell. The player walks up and down the road by dragging or with the wheel, and picks whatever stands there by
 * buttons laid over the picture, so the camp also works with a keyboard and a screen reader.
 */
export function roadCampScene(drawnWith: CampDrawnWith): CampSceneMaker {
  return (...asked) => new RoadCampScene(drawnWith, ...asked);
}

/** Something the player can pick: its button, and the ring that shows it picked. A building's button is its name alone, so the building itself is covered too, to be pointed at and clicked anywhere. */
interface Pickable extends Ringed {
  readonly target: CampTarget;
  readonly button: HTMLButtonElement;
  readonly covering: HTMLElement | null;
}

/** The viewer before the mission board, on the way there or on the way back. */
interface Visit {
  readonly sheets: SheetsOver;
  readonly atOnce: boolean;
  readonly come: () => void;
  /** Says that they are back on the road; null until they leave the board. */
  readonly back: (() => void) | null;
}

/** A plate that takes the player to another part of the camp. */
function signpost(text: string, label: string): HTMLButtonElement {
  return el("button", { className: "camp-plate camp-way", attrs: { type: "button", "aria-label": label } }, el("span", { className: "plate" }, text));
}

class RoadCampScene implements CampScene {
  readonly element: HTMLElement;
  private readonly look: CampLook;
  private readonly pick: (target: CampTarget | null) => void;
  private readonly sheets: SheetMaker;
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly canvas: HTMLCanvasElement;
  private readonly overlay: Overlay;
  private readonly curtain: Curtain;
  private readonly library: ModelLibrary;
  private readonly resize = new ResizeObserver(() => this.fit());
  private readonly stopListening: () => void;
  private readonly pickables = new Map<string, Pickable>();
  private readonly signs = { cemetery: signpost("Cemetery", "Go to the cemetery"), camp: signpost("Camp", "Back to the camp") } as const;
  private readonly makeStage: (plan: RoadPlan) => CampStage;
  private readonly still: () => boolean;
  private stage: CampStage | null = null;
  private stageKey = "";
  /** The missions whose sheets hang on the board, as the stage was told of them, and whether their picture is still being made. */
  private nailed = "";
  private nailing = false;
  private visit: Visit | null = null;
  private model: CampSceneModel | null = null;
  /** Where each fighter belonged, or lay in their grave, when last shown, by id. */
  private belonged: ReadonlyMap<string, GroundPoint> = new Map();
  /** The fighter whom the viewer goes with to where they were sent, until the player goes elsewhere or picks another. */
  private followed: string | null = null;
  /** Whether the player has seen the camp since they last came to it: only then does anybody walk. */
  private isLookedAt = false;
  private pointed: CampTarget | null = null;
  private stale = true;
  private last = performance.now();

  constructor({ makeEngine, readModel, drawn, still }: CampDrawnWith, { look }: CampSetting, pick: (target: CampTarget | null) => void, sheets: SheetMaker, whereabouts: Whereabouts, hear: CampListener, room: () => Room) {
    this.look = look;
    this.pick = pick;
    this.sheets = sheets;
    this.still = still;
    // Whatever can be picked lies over the picture, so a click on the picture itself is one beside all of it.
    this.canvas = el("canvas", { className: "camp-canvas", attrs: { "aria-hidden": "true" }, onClick: () => this.pick(null) });
    const layer = el("div", { className: "camp-overlay" });
    this.element = el("div", { className: "camp-scene road", attrs: { "data-testid": "camp-scene", "data-scene": "camp", "data-state": "loading" } }, this.canvas, layer);
    this.overlay = new Overlay(layer);
    this.engine = makeEngine(this.canvas);
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.curtain = new Curtain(this.element, "Setting up camp…");
    this.library = new ModelLibrary(this.scene, readModel);
    this.makeStage = (plan) => new CampStage(this.scene, plan, look, this.library, drawn, whereabouts, {
      changed: () => {
        this.stale = true;
      },
      rested: () => {
        if (this.model) this.show(this.model);
      },
      hear,
      clear: () => this.partOf(room()),
      still,
    });
    this.stopListening = listenForDrags(this.element, {
      drag: (right, down) => {
        this.followed = null;
        const metres = this.stage?.camera.metresPerPixel(this.element.clientHeight) ?? 0;
        this.stage?.camera.move(down * metres * 2, -right * metres);
      },
      nearer: (notches) => {
        this.followed = null;
        this.stage?.camera.move(notches * NOTCH, 0);
      },
    });
    this.resize.observe(this.element);
    this.setShown(true);
  }

  readonly board: StandingBoard = {
    comeUp: (sheets, atOnce) => {
      this.pointed = null;
      this.overlay.element.hidden = true;
      this.markPicked();
      this.visit?.back?.();
      return new Promise((come) => {
        this.visit = { sheets, atOnce, come, back: null };
      });
    },
    goBack: (atOnce) => {
      this.overlay.element.hidden = false;
      this.stage?.camera.letBack(atOnce);
      this.stale = true;
      return new Promise((back) => {
        if (this.visit) this.visit = { ...this.visit, back };
        else back();
        if (atOnce) this.endVisit();
      });
    },
  };

  show(model: CampSceneModel): void {
    this.model = model;
    const plan = this.planFor(model.buildings);
    const stage = this.stage;
    if (!stage) return;
    stage.build(model.buildings);
    this.showBuildings(model.buildings, plan);
    const bound = stage.settle(model, this.isLookedAt && !this.still());
    const { places } = stage;
    const present = new Set(["missions", "hire", ...model.buildings.map(({ id }) => `building ${id}`), ...places.map(({ id }) => `fighter ${id}`)]);
    const graves = stage.bury(model.dead, this.look);
    for (const { id } of graves) present.add(`grave ${id}`);
    for (const place of places) this.showFighter(place);
    for (const grave of graves) this.showGrave(grave);
    this.showSigns(stage);
    this.showHire(pointAt(this.look.gathering.hire, groundUnderfoot(plan, this.look.gathering.hire)));
    this.showBoard(plan, model);
    for (const [name, { button, covering }] of this.pickables) {
      if (present.has(name)) continue;
      this.overlay.take(button);
      if (covering) this.overlay.take(covering);
      this.pickables.delete(name);
    }
    this.markPicked();
    this.followPicked(new Map([...bound, ...graves.map(({ id, ground }) => [id, ground] as const)]), [...places, ...graves]);
    this.stale = true;
    this.sayState();
  }

  setShown(shown: boolean): void {
    this.engine.stopRenderLoop();
    if (!shown) {
      this.isLookedAt = false;
      if (this.visit?.back) this.endVisit();
      return;
    }
    this.last = performance.now();
    this.stale = true;
    this.engine.runRenderLoop(() => this.draw());
  }

  dispose(): void {
    this.resize.disconnect();
    this.stopListening();
    this.element.remove();
    retireEngine(this.engine, () => this.scene.dispose());
  }

  /** Has the viewer go to the fighter picked, and with them, when something has sent them elsewhere, such as a wound to a sickbed or a death to their grave. */
  private followPicked(belong: ReadonlyMap<string, GroundPoint>, places: readonly { readonly id: string; readonly ground: Vector3 }[]): void {
    const picked = this.model?.selected?.kind === "fighter" ? this.model.selected.id : "";
    const [before, now] = [this.belonged.get(picked), belong.get(picked)];
    this.belonged = belong;
    if (this.followed !== picked) this.followed = null;
    if (!before || !now || (before.x === now.x && before.z === now.z)) return;
    this.followed = picked;
    const place = places.find(({ id }) => id === picked);
    if (place) this.stage?.camera.see(place.ground);
  }

  /** Keeps the buttons and rings of those on the move with them, and the viewer with the one they go with. */
  private goWith(walkers: readonly FighterPlace[]): void {
    if (walkers.length === 0) return;
    for (const place of walkers) {
      this.layFighter(place);
      if (place.id === this.followed) this.stage?.camera.see(place.ground);
    }
    this.ringPicked();
    this.stale = true;
  }

  /** The lie of the camp, the same as long as its buildings are: raising one leaves the rest where they were. */
  private planFor(buildings: readonly SceneBuilding[]): RoadPlan {
    const key = buildings.map(({ id }) => id).join();
    if (!this.stage || key !== this.stageKey) {
      this.stageKey = key;
      this.stage = this.makeStage(layRoad(buildings.map(({ id }) => ({ id, heals: (this.look.lifeAt(id).beds?.length ?? 0) > 0 }))));
    }
    return this.stage.plan;
  }

  private draw(): void {
    const now = performance.now();
    const passed = (now - this.last) / MS;
    this.last = now;
    const stage = this.stage;
    if (!stage) return;
    const seconds = Math.min(LONGEST_FRAME, passed);
    this.lead(stage);
    const moved = stage.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight(), !this.curtain.isClosed);
    this.goWith(stage.walkers);
    this.curtain.draw({ loading: this.loading, isReady: () => stage.isReady(), draw: () => stage.draw() }, passed);
    // Where things are on the screen is known only once they have been drawn.
    if (!this.curtain.isClosed && (moved || this.stale)) this.layButtons();
    this.isLookedAt = !this.curtain.isClosed;
    this.laySheets(stage);
    this.sayState();
  }

  /** Keeps the viewer who came to read the missions before the board, and says once they are there. */
  private lead(stage: CampStage): void {
    const visit = this.visit;
    const standing = missionBoardOf(this.look.gathering);
    if (!visit || visit.back || !standing) return;
    const view = { wide: this.element.clientWidth, high: this.element.clientHeight };
    if (view.wide === 0) return;
    stage.camera.lead(readingSpot(standing, groundUnderfoot(stage.plan, standing), this.model?.missions.length ?? 0, visit.sheets.room(), view, stage.camera.camera.fov), visit.atOnce);
    if (stage.camera.atSpot && !this.curtain.isClosed) visit.come();
  }

  /** Has the sheets laid over the picture follow the board's own, which are seen only until those hide them. */
  private laySheets(stage: CampStage): void {
    const visit = this.visit;
    if (!visit) return;
    const { way, camera, fromSpot } = stage.camera;
    const seenWith = (look: Matrix) => {
      const seen = seenBy(camera, look, this.element.clientWidth, this.element.clientHeight);
      return (corners: readonly Vector3[]) => {
        const points = corners.map(seen);
        return points.includes(null) ? null : (points as unknown as Corners);
      };
    };
    const [now, close] = [seenWith(lookOf(camera)), seenWith(fromSpot)];
    const nailed = (stage.sheets?.corners ?? []).flatMap((corners) => {
      const last = close(corners);
      return last ? [{ now: now(corners), close: last }] : [];
    });
    stage.sheets?.setShown(!visit.sheets.follow(nailed, way));
    if (visit.back && way === 0) this.endVisit();
  }

  /** The viewer is back on the road, or no longer looks. */
  private endVisit(): void {
    this.visit?.back?.();
    this.visit = null;
    this.stage?.sheets?.setShown(true);
  }

  /** The plates go over their buildings' tops, and what covers the buildings over them, once those are known. */
  private layButtons(): void {
    this.stale = false;
    for (const plot of this.stage?.plan.plots ?? []) {
      const placed = this.pickables.get(`building ${plot.id}`);
      const top = this.stage?.sites.topOf(plot.id);
      if (placed && top !== null && top !== undefined) this.overlay.lay(placed.button, new Vector3(plot.x, top + PLATE_ABOVE, plot.z), 0);
      if (!placed?.covering) continue;
      this.overlay.cover(placed.covering, this.stage?.sites.outlineOf(plot.id) ?? []);
      placed.covering.classList.toggle("unlit", !this.stage?.lightsUp(plot.id));
    }
    if (this.stage) this.overlay.arrange(this.stage.camera.camera, this.element.clientWidth, this.element.clientHeight);
  }

  private fit(): void {
    // Put away, it has no size, and keeps the one it had.
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.stale = true;
  }

  /** Which part of the picture a part of the view is. */
  private partOf({ left, top, wide, high }: Room): PicturePart {
    const [width, height] = [Math.max(1, this.element.clientWidth), Math.max(1, this.element.clientHeight)];
    return { right: (2 * left + wide) / width - 1, up: 1 - (2 * top + high) / height, wide: wide / width, high: high / height };
  }

  private get loading(): boolean {
    return this.nailing || (this.stage?.loading ?? true);
  }

  /** `building`: all of the camp is there, and the player watches something of it go up or come down. */
  private sayState(): void {
    const state = this.curtain.isClosed || this.loading ? "loading" : this.stage?.sites.busy ? "building" : "ready";
    if (this.element.dataset["state"] !== state) this.element.dataset["state"] = state;
  }

  private showBuildings(buildings: readonly SceneBuilding[], plan: RoadPlan): void {
    for (const building of buildings) {
      const plot = plan.plots.find(({ id }) => id === building.id);
      if (!plot) continue;
      const height = plan.heightAt(plot);
      const button = this.pickable(`building ${building.id}`, { kind: "building", id: building.id }, "camp-plate", building.name, pointAt(plot, height), RING.building * plot.scale, { "data-plot": building.id, "data-focus": `plot:${building.id}` });
      button.className = `camp-plate status-${building.status}`;
      button.replaceChildren(el("span", { className: "plate" }, building.name, building.level > 0 && el("span", { className: "pips" }, ...Array.from({ length: building.maxLevel }, (_, index) => el("span", { className: index < building.level ? "pip pip-on" : "pip" })))));
      this.overlay.lay(button, pointAt(plot, height), 0);
    }
  }

  private showFighter(place: FighterPlace): void {
    const { id, ground } = place;
    const fighter = this.model?.band.find((member) => member.id === id);
    if (!fighter) return;
    const { name, role } = fighter.figure;
    const button = this.pickable(`fighter ${id}`, { kind: "fighter", id }, "camp-figure-button", `${name}, ${role}`, ground, RING.fighter, { "data-fighter": id, "data-focus": `fighter:${id}` });
    button.replaceChildren(el("span", { className: "plate" }, name));
    this.layFighter(place);
  }

  /** Lays a fighter's button and ring where they are. */
  private layFighter({ id, ground, raised, tall, wide }: FighterPlace): void {
    const name = `fighter ${id}`;
    const pickable = this.pickables.get(name);
    if (!pickable) return;
    this.pickables.set(name, { ...pickable, at: ground.add(new Vector3(0, raised, 0)) });
    this.overlay.lay(pickable.button, ground, tall, wide);
  }

  private showGrave({ id, ground }: GravePlace): void {
    const fighter = this.model?.dead.find((candidate) => candidate.id === id);
    if (!fighter) return;
    const { name, role } = fighter.figure;
    const button = this.pickable(`grave ${id}`, { kind: "fighter", id }, "camp-figure-button", `The grave of ${name}, ${role}`, ground, RING.grave, { "data-grave": id, "data-focus": `fighter:${id}` });
    button.replaceChildren(el("span", { className: "plate" }, name));
    this.overlay.lay(button, ground.add(new Vector3(0, 0, -GRAVE.before)), GRAVE.tall, GRAVE.wide);
  }

  /** The way to the cemetery, and back to the camp from there: each from the picture's edge while what it leads to is off that side. */
  private showSigns({ plan, camera }: CampStage): void {
    const { cemetery, camp } = this.signs;
    this.overlay.point(cemetery, pointAt(CEMETERY_GATE, groundUnderfoot(plan, CEMETERY_GATE)), "left");
    this.overlay.point(camp, Vector3.Zero(), "right");
    const goTo = (spot: () => RoadSpot) => () => {
      this.followed = null;
      camera.goTo(spot());
    };
    cemetery.onclick = goTo(() => ({ along: GRAVES_FROM, aside: -camera.leftmost }));
    camp.onclick = goTo(() => COMING_IN);
  }

  private showHire(at: Vector3): void {
    const button = this.pickable("hire", { kind: "hire" }, "camp-hire", "Hire a fighter", at, RING.hire, { "data-focus": "hire" });
    button.replaceChildren(el("span", { className: "plate" }, "Hire"), el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"));
    this.overlay.lay(button, at, 0);
  }

  /** The board the missions are nailed to, a sheet for each, opens them. */
  private showBoard(plan: RoadPlan, { missions }: CampSceneModel): void {
    const board = missionBoardOf(this.look.gathering);
    if (!board) return;
    const at = pointAt(board, groundUnderfoot(plan, board));
    const button = this.pickable("missions", { kind: "missions" }, "camp-figure-button board", "Mission board", at, RING.board, { "data-focus": "board" });
    button.replaceChildren(el("span", { className: "plate" }, "Missions"));
    this.overlay.lay(button, at, BOARD.high, BOARD.wide / BOARD.high);
    const key = JSON.stringify([this.stageKey, missions]);
    if (key === this.nailed) return;
    this.nailed = key;
    this.nailing = true;
    const stillWanted = () => key === this.nailed && !this.engine.isDisposed;
    this.sheets(missions).catch((error: unknown) => {
      console.warn("The missions' sheets couldn't be drawn", error);
      return null;
    }).then((strip) => {
      if (!stillWanted()) return;
      this.nailing = false;
      this.stage?.sheets?.nail(strip);
    }).catch((error: unknown) => console.warn("The missions' sheets couldn't be nailed up", error));
  }

  /** The button of something that can be picked, made the first time; where it stands may change. */
  private pickable(name: string, target: CampTarget, className: string, label: string, at: Vector3, ring: number, attrs: Readonly<Record<string, string>>): HTMLButtonElement {
    const before = this.pickables.get(name);
    const button = before?.button ?? this.pointable(el("button", { className, attrs: { type: "button", ...attrs }, onClick: () => this.pick(target) }), target);
    const covering = before ? before.covering : this.coveringOf(target);
    button.setAttribute("aria-label", label);
    this.pickables.set(name, { target, button, covering, at, ring });
    return button;
  }

  /** What covers a building in the picture; a keyboard and a screen reader have its button. */
  private coveringOf(target: CampTarget): HTMLElement | null {
    if (target.kind !== "building") return null;
    return this.pointable(el("div", { className: "camp-building", attrs: { "aria-hidden": "true", "data-building": target.id }, onClick: () => this.pick(target) }), target);
  }

  /** Shows what an element stands for as pointed at while the pointer is over it. */
  private pointable<E extends HTMLElement>(element: E, target: CampTarget): E {
    const point = (to: CampTarget | null) => () => {
      this.pointed = to;
      this.markPicked();
    };
    element.addEventListener("pointerenter", point(target));
    element.addEventListener("pointerleave", point(null));
    return element;
  }

  private markPicked(): void {
    const selected = this.model?.selected ?? null;
    for (const { target, button, covering } of this.pickables.values()) {
      const picked = isSameTarget(target, selected);
      for (const { classList } of covering ? [button, covering] : [button]) {
        classList.toggle("selected", picked);
        classList.toggle("pointed", isSameTarget(target, this.pointed));
      }
      button.setAttribute("aria-pressed", String(picked));
    }
    this.ringPicked();
  }

  private ringPicked(): void {
    const selected = this.model?.selected ?? null;
    const ringOf = (target: CampTarget | null) => [...this.pickables.values()].find((pickable) => target !== null && isSameTarget(pickable.target, target)) ?? null;
    this.stage?.ring(ringOf(selected), isSameTarget(this.pointed, selected) ? null : ringOf(this.pointed));
  }
}
