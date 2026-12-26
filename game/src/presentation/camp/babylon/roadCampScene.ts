import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, Camera, Matrix } from "@babylonjs/core";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { ReadModel } from "../../battle/babylon/modelLibrary";
import { retireEngine } from "../../battle/babylon/retireEngine";
import type { Corners, Point } from "../../dom/board/missionBoardView";
import { isWithin } from "../../dom/board/perspective";
import { hearHeldKeys, HeldKeys, SHOWS_MORE } from "../../dom/cameraKeys";
import { el } from "../../dom/elements";
import { isSameTarget } from "../campScene";
import type { CampListener, Steered } from "../campMoments";
import type { FramePace } from "../framePace";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SheetMaker, SheetsOver, StandingBoard } from "../campScene";
import type { CampLook } from "../road/campLook";
import { COMING_IN } from "../road/campView";
import { CEMETERY_GATE } from "../road/cemetery";
import { listenForDrags } from "../../dom/dragging";
import type { PointerPlace } from "../../dom/dragging";
import { BOARD, plankCorners, readingSpot } from "../road/missionBoard";
import type { Room } from "../road/missionBoard";
import { missionBoardOf } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import { layRoad } from "../road/roadPlan";
import type { CampDrawingMaker, Ringed } from "./campDrawing";
import { pointAt } from "./campModels";
import { CampStage } from "./campStage";
import type { GravePlace, PersonsPlace } from "./campStage";
import { Curtain } from "./curtain";
import { lookOf, Overlay, seenBy } from "./overlay";
import { RING_COLOURS } from "./rings";
import type { PicturePart, PicturePoint } from "./roadCamera";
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
  /** How far everything moves on between two frames. */
  readonly pace: FramePace;
}

/** How wide the rings are round what can be picked, in metres. */
const RING = { person: 1.15, hire: 1, board: 3.6, building: 6.2, grave: 2.1 } as const;
/** How high over a building's top its plate hangs, in metres. */
const PLATE_ABOVE = 0.35;
/** What a grave covers to the pointer: from this far before its middle, so tall, both in metres, and this share of it wide. */
const GRAVE = { before: 1.1, tall: 1.9, wide: 0.6 } as const;
/** Whoever goes up to a fighter, a grave or the place to hire at looks at them so high, in metres. */
const MIDDLE = 1;
/** How fast held keys move the viewer: over the ground, in a second, this share of how far off what they look at is; to the sides, in radians a second; and nearer, in notches of a wheel a second. */
const BY_KEYS = { move: 0.8, turn: 1.2, nearer: 5 } as const;
const MS = 1000;
/** What the names of the dead begin with among what can be picked, for as long as they are seen on the way to their graves. */
const BODY = "body ";

/**
 * The camp in 3D: the band gathered in front, and beyond the bridge the road climbing past the buildings to the gate
 * of Hell. The player drags the ground along to move, goes up to what they point at with the wheel, looks round with the
 * right button, and picks whatever stands there by buttons laid over the picture, so the camp also works with a keyboard
 * and a screen reader.
 */
export function roadCampScene(drawnWith: CampDrawnWith): CampSceneMaker {
  return (...asked) => new RoadCampScene(drawnWith, ...asked);
}

/** Something the player can pick: its button, and the ring that shows it picked. The thing itself is covered too, in its own outline, to be pointed at and clicked anywhere, and to light up. */
interface Pickable extends Ringed {
  readonly target: CampTarget;
  /** The points of it furthest out on every side: what it covers, from wherever it is seen. */
  readonly outline: (stage: CampStage) => readonly Vector3[];
  readonly button: HTMLButtonElement;
  readonly covering: HTMLElement;
}

/** Somebody seen in the camp: one of the band, a villager, or one of the dead who is carried to their grave. */
interface Person {
  readonly kind: "fighter" | "villager";
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly isDead: boolean;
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
  private readonly hear: CampListener;
  private readonly stopListening: readonly (() => void)[];
  private readonly keys = new HeldKeys();
  private readonly pickables = new Map<string, Pickable>();
  private readonly signs = { cemetery: signpost("Cemetery", "Go to the cemetery"), camp: signpost("Camp", "Back to the camp") } as const;
  private readonly makeStage: (plan: RoadPlan) => CampStage;
  private readonly still: () => boolean;
  private readonly pace: FramePace;
  private stage: CampStage | null = null;
  private stageKey = "";
  /** The missions whose sheets hang on the board, as the stage was told of them, and whether their picture is still being made. */
  private nailed = "";
  private nailing = false;
  private visit: Visit | null = null;
  private model: CampSceneModel | null = null;
  /** Where everybody belonged, or lay in their grave, when last shown, by id. */
  private belonged: ReadonlyMap<string, GroundPoint> = new Map();
  /** Whom the viewer goes with to where they were sent, until the player goes elsewhere or picks another. */
  private followed: string | null = null;
  /** What the viewer goes up to with the wheel, for as long as the pointer stays where it was: on the way it is seen elsewhere. */
  private goal: { readonly pointer: PointerPlace; readonly spot: Vector3 | null } | null = null;
  /** Whether the player has seen the camp since they last came to it: only then does anybody walk. */
  private isLookedAt = false;
  /** The name of what is pointed at among what can be picked: one of the dead may be there twice, in their grave and on the way to it. */
  private pointed: string | null = null;
  /** Whether everything that can be picked is lit up, as the player asks for it with a key held. */
  private isAllLit = false;
  private stale = true;
  private last = performance.now();

  constructor({ makeEngine, readModel, drawn, still, pace }: CampDrawnWith, { look }: CampSetting, pick: (target: CampTarget | null) => void, sheets: SheetMaker, whereabouts: Whereabouts, hear: CampListener, room: () => Room) {
    this.look = look;
    this.pick = pick;
    this.sheets = sheets;
    this.hear = hear;
    this.still = still;
    this.pace = pace;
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
    this.stopListening = [
      listenForDrags(this.element, {
        drag: (right, down, from) => this.steer("moves", ({ camera }) => camera.drag(right, down, this.pointOf(from), this.element.clientHeight)),
        nearer: (notches, to) => {
          const goal = notches > 0 ? this.goalAt(to) : null;
          this.steer("nears", ({ camera }) => camera.nearer(notches, goal?.spot ?? null));
          this.goal = goal;
        },
        look: (turn, tilt) => this.steer("looksRound", ({ camera }) => camera.look(turn, tilt)),
      }),
      hearHeldKeys(this.keys, { view: this.element.ownerDocument.defaultView ?? window, holdable: () => [SHOWS_MORE] }),
    ];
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
    isAt: (at) => this.isOnPlanks(at),
  };

  show(model: CampSceneModel): void {
    this.model = model;
    const plan = this.planFor(model.buildings);
    const stage = this.stage;
    if (!stage) return;
    stage.build(model.buildings);
    this.showBuildings(model.buildings, plan);
    const bound = stage.settle(model, this.isLookedAt && !this.still());
    const graves = stage.bury(this.look);
    const { places } = stage;
    const present = new Set(["missions", "hire", ...model.buildings.map(({ id }) => `building ${id}`), ...places.map(({ id }) => this.nameOf(id)), ...graves.map(({ id }) => `grave ${id}`)]);
    for (const grave of graves) this.showGrave(grave);
    for (const place of places) this.showPerson(place);
    this.showSigns(stage);
    this.showHire(pointAt(this.look.gathering.hire, groundUnderfoot(plan, this.look.gathering.hire)));
    this.showBoard(plan, model);
    this.keepOnly((name) => present.has(name));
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
    // What was typed on another screen was not meant for the camp.
    this.keys.letGoOfAll();
    this.last = performance.now();
    this.stale = true;
    this.engine.runRenderLoop(() => this.draw());
  }

  dispose(): void {
    this.resize.disconnect();
    for (const stop of this.stopListening) stop();
    this.element.remove();
    retireEngine(this.engine, () => this.scene.dispose());
  }

  /** Has the viewer go to whoever is picked, and with them, when something has sent them elsewhere, such as a wound to a sickbed or a death to their grave. */
  private followPicked(belong: ReadonlyMap<string, GroundPoint>, places: readonly { readonly id: string; readonly ground: Vector3 }[]): void {
    const selected = this.model?.selected;
    const picked = selected?.kind === "fighter" || selected?.kind === "villager" ? selected.id : "";
    const [before, now] = [this.belonged.get(picked), belong.get(picked)];
    this.belonged = belong;
    if (this.followed !== picked || !now) this.followed = null;
    if (!before || !now || (before.x === now.x && before.z === now.z)) return;
    // Nobody is made to go along with a funeral: the viewer waits for it at the grave.
    this.followed = this.stage?.isCarried(picked) ? null : picked;
    const place = places.findLast(({ id }) => id === picked);
    if (place) this.stage?.camera.see(place.ground);
  }

  /** Takes away what can no longer be picked. */
  private keepOnly(isThere: (name: string) => boolean): void {
    for (const [name, { button, covering }] of this.pickables) {
      if (isThere(name)) continue;
      this.overlay.take(button);
      this.overlay.take(covering);
      this.pickables.delete(name);
      if (this.pointed === name) this.pointed = null;
    }
  }

  /** Keeps the buttons and rings of those on the move with them, and the viewer with the one they go with. The dead are on the move for as long as they are seen. */
  private goWith(walkers: readonly PersonsPlace[]): void {
    const seen = new Set(walkers.map(({ id }) => this.nameOf(id)));
    this.keepOnly((name) => !name.startsWith(BODY) || seen.has(name));
    if (walkers.length === 0) return;
    for (const place of walkers) {
      // One who has only now come out of the gate of Hell has no button yet.
      if (this.pickables.has(this.nameOf(place.id))) this.layPerson(place);
      else this.showPerson(place);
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
    this.lightAll(this.keys.isHeld(SHOWS_MORE));
    for (const seconds of this.pace(passed)) this.moveOn(stage, seconds);
    this.curtain.draw({ loading: this.loading, isReady: () => stage.isReady(), draw: () => stage.draw() }, passed);
    // Where things are on the screen is known only once they have been drawn.
    if (!this.curtain.isClosed && this.stale) this.layButtons(stage);
    this.isLookedAt = !this.curtain.isClosed;
    this.laySheets(stage);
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
    this.lead(stage);
    this.goByKeys(seconds);
    if (stage.update(seconds, this.engine.getRenderWidth() / this.engine.getRenderHeight(), !this.curtain.isClosed)) this.stale = true;
    this.goWith(stage.walkers);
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
    const [now, close] = [this.cornersSeen(camera, lookOf(camera)), this.cornersSeen(camera, fromSpot)];
    const nailed = (stage.sheets?.corners ?? []).flatMap((corners) => {
      const last = close(corners);
      return last ? [{ now: now(corners), close: last }] : [];
    });
    stage.sheets?.setShown(!visit.sheets.follow(nailed, way));
    if (visit.back && way === 0) this.endVisit();
  }

  /** Finds where in the view the corners of something are seen, or null while any of them isn't before the viewer. */
  private cornersSeen(camera: Camera, look: Matrix): (corners: readonly Vector3[]) => Corners | null {
    const seen = seenBy(camera, look, this.element.clientWidth, this.element.clientHeight);
    return (corners) => {
      const points = corners.map(seen);
      return points.includes(null) ? null : (points as unknown as Corners);
    };
  }

  /** Whether the planks of the mission board are seen at a point of the window. */
  private isOnPlanks(at: Point): boolean {
    const board = missionBoardOf(this.look.gathering);
    if (!board || !this.stage) return false;
    const ground = groundUnderfoot(this.stage.plan, board);
    const { camera } = this.stage.camera;
    const corners = this.cornersSeen(camera, lookOf(camera))(plankCorners(board).map(({ x, y, z }) => new Vector3(x, ground + y, z)));
    const { left, top } = this.element.getBoundingClientRect();
    return corners !== null && isWithin(corners, { x: at.x - left, y: at.y - top });
  }

  /** The viewer is back on the road, or no longer looks. */
  private endVisit(): void {
    this.visit?.back?.();
    this.visit = null;
    this.stage?.sheets?.setShown(true);
  }

  /** The plates go over their buildings' tops, and what covers things over them, once those are known. */
  private layButtons(stage: CampStage): void {
    // Whoever isn't drawn yet can't be covered before they are.
    this.stale = stage.band.loading;
    for (const plot of stage.plan.plots) {
      const button = this.pickables.get(`building ${plot.id}`)?.button;
      const top = stage.sites.topOf(plot.id);
      if (button && top !== null) this.overlay.lay(button, new Vector3(plot.x, top + PLATE_ABOVE, plot.z), 0);
    }
    for (const { target, covering, outline } of this.pickables.values()) {
      this.overlay.cover(covering, outline(stage));
      covering.classList.toggle("unlit", !stage.lightsUp(target));
    }
    this.overlay.arrange(stage.camera.camera, this.element.clientWidth, this.element.clientHeight);
  }

  private fit(): void {
    // Put away, it has no size, and keeps the one it had.
    if (this.element.clientWidth === 0) return;
    this.engine.resize();
    this.stale = true;
  }

  /** The player moves the viewer by hand, which they can't while they read the missions. */
  private steer(how: Steered, move: (stage: CampStage) => void): void {
    if (!this.stage || (this.visit && !this.visit.back)) return;
    this.leaveOff();
    move(this.stage);
    this.hear({ type: "steered", how });
  }

  /** Moves the viewer by the keys held. */
  private goByKeys(seconds: number): void {
    const move = this.keys.takeMove();
    if (!move) return;
    const { right, forward, turn, zoom } = move;
    if (right !== 0 || forward !== 0) {
      this.steer("moves", ({ camera }) => {
        const metres = BY_KEYS.move * camera.bound.away * seconds;
        camera.move(right * metres, forward * metres);
      });
    }
    if (turn !== 0) this.steer("looksRound", ({ camera }) => camera.look(-turn * BY_KEYS.turn * seconds, 0));
    if (zoom !== 0) this.steer("nears", ({ camera }) => camera.nearer(zoom * BY_KEYS.nearer * seconds, null));
  }

  /** The player goes elsewhere: the viewer neither goes with anybody any more nor up to anything. */
  private leaveOff(): void {
    this.followed = null;
    this.goal = null;
  }

  /** What is pointed at, for as long as the pointer stays there: what comes under it on the way is something else. */
  private goalAt(pointer: PointerPlace): NonNullable<RoadCampScene["goal"]> {
    if (this.goal && this.goal.pointer.x === pointer.x && this.goal.pointer.y === pointer.y) return this.goal;
    return { pointer, spot: this.spotAt(pointer) };
  }

  /** What is seen at a place in the window: whoever stands there, or the nearest of all that does, but not the ground seen through a building. */
  private spotAt(pointer: PointerPlace): Vector3 | null {
    const { stage } = this;
    const pickable = this.pointed === null ? undefined : this.pickables.get(this.pointed);
    const building = pickable?.target.kind === "building" ? pickable.target.id : null;
    if (pickable && building === null) return pickable.at.add(new Vector3(0, MIDDLE, 0));
    const seen = stage?.firstSeen(stage.camera.rayThrough(this.pointOf(pointer))) ?? null;
    if (!pickable || building === null) return seen;
    const isOfIt = seen !== null && Math.hypot(seen.x - pickable.at.x, seen.z - pickable.at.z) < pickable.ring / 2;
    if (isOfIt) return seen;
    const top = stage?.sites.topOf(building) ?? pickable.at.y;
    return new Vector3(pickable.at.x, (pickable.at.y + top) / 2, pickable.at.z);
  }

  private pointOf({ x, y }: PointerPlace): PicturePoint {
    const { left, top } = this.element.getBoundingClientRect();
    return this.partOf({ left: x - left, top: y - top, wide: 0, high: 0 });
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

  /** Shows somebody where they are. */
  private showPerson(place: PersonsPlace): void {
    const person = this.whoIs(place.id);
    if (!person) return;
    const { kind, id, name, role, isDead } = person;
    const as = isDead ? "body" : kind;
    const button = this.pickable(this.nameOf(id), { kind, id }, "camp-figure-button", isDead ? `The body of ${name}, ${role}` : `${name}, ${role}`, place.ground, RING.person, { [`data-${as}`]: id, "data-focus": `${as}:${id}` });
    button.replaceChildren(el("span", { className: "plate" }, name, kind === "villager" && el("span", { className: "plate-trade" }, role)));
    this.layPerson(place);
  }

  /** What somebody who is seen is called among what can be picked. The dead have their graves there too, as those may be far from where they are carried yet. */
  private nameOf(id: string): string {
    if (this.look.villager(id)) return `villager ${id}`;
    return this.isDead(id) ? `${BODY}${id}` : `fighter ${id}`;
  }

  private isDead(id: string): boolean {
    return this.model?.dead.some((fighter) => fighter.id === id) ?? false;
  }

  private whoIs(id: string): Person | null {
    const fighter = [...(this.model?.band ?? []), ...(this.model?.dead ?? [])].find((member) => member.id === id);
    if (fighter) return { kind: "fighter", id, name: fighter.figure.name, role: fighter.figure.role, isDead: this.isDead(id) };
    const villager = this.look.villager(id);
    return villager && { kind: "villager", id, name: villager.name, role: villager.trade, isDead: false };
  }

  /** Lays somebody's button and ring where they are. */
  private layPerson({ id, ground, raised, tall, wide }: PersonsPlace): void {
    const name = this.nameOf(id);
    const pickable = this.pickables.get(name);
    if (!pickable) return;
    this.pickables.set(name, { ...pickable, at: ground.add(new Vector3(0, raised, 0)) });
    this.overlay.lay(pickable.button, ground, tall, wide);
  }

  private showGrave({ id, ground }: GravePlace): void {
    const fighter = this.model?.dead.find((candidate) => candidate.id === id);
    if (!fighter) return;
    const { name, role } = fighter.figure;
    const button = this.pickable(`grave ${id}`, { kind: "fighter", id }, "camp-figure-button", `The grave of ${name}, ${role}`, ground, RING.grave, { "data-grave": id, "data-focus": `fighter:${id}` }, (stage) => stage.graveOutlineOf(id));
    button.replaceChildren(el("span", { className: "plate" }, name));
    this.overlay.lay(button, ground.add(new Vector3(0, 0, -GRAVE.before)), GRAVE.tall, GRAVE.wide);
  }

  /** The way to the cemetery, and back to the camp from there: each from the picture's edge while what it leads to is off that side. */
  private showSigns({ plan, camera }: CampStage): void {
    const { cemetery, camp } = this.signs;
    this.overlay.point(cemetery, pointAt(CEMETERY_GATE, groundUnderfoot(plan, CEMETERY_GATE)), "left");
    this.overlay.point(camp, Vector3.Zero(), "right");
    cemetery.onclick = () => {
      this.leaveOff();
      camera.seeGraves();
    };
    camp.onclick = () => {
      this.leaveOff();
      camera.goTo(COMING_IN);
    };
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
  private pickable(name: string, target: CampTarget, className: string, label: string, at: Vector3, ring: number, attrs: Readonly<Record<string, string>>, outline: Pickable["outline"] = (stage) => stage.outlineOf(target)): HTMLButtonElement {
    const before = this.pickables.get(name);
    const button = before?.button ?? this.pointable(el("button", { className, attrs: { type: "button", ...attrs }, onClick: () => this.pick(target) }), name);
    const covering = before?.covering ?? this.coveringOf(name, target);
    button.setAttribute("aria-label", label);
    const isVillager = target.kind === "villager";
    for (const { classList } of [button, covering]) classList.toggle("villager", isVillager);
    this.pickables.set(name, { target, outline, button, covering, at, ring, ...(isVillager && { colour: RING_COLOURS.villager }) });
    return button;
  }

  /** What covers a thing in the picture; a keyboard and a screen reader have its button. */
  private coveringOf(name: string, target: CampTarget): HTMLElement {
    return this.pointable(el("div", { className: "camp-covering", attrs: { "aria-hidden": "true", "data-covers": name }, onClick: () => this.pick(target) }), name);
  }

  /** Shows what an element stands for, by its name among what can be picked, as pointed at while the pointer is over it. */
  private pointable<E extends HTMLElement>(element: E, name: string): E {
    const point = (to: string | null) => () => {
      this.pointed = to;
      this.markPicked();
      // Whoever is pointed at may hold themselves otherwise than when they were covered last.
      this.stale = true;
    };
    element.addEventListener("pointerenter", point(name));
    element.addEventListener("pointerleave", point(null));
    return element;
  }

  private markPicked(): void {
    const selected = this.model?.selected ?? null;
    for (const [name, { target, button, covering }] of this.pickables) {
      const picked = isSameTarget(target, selected);
      for (const { classList } of [button, covering]) {
        classList.toggle("selected", picked);
        classList.toggle("pointed", name === this.pointed);
      }
      button.setAttribute("aria-pressed", String(picked));
    }
    this.ringPicked();
  }

  /** Only what is picked has a ring: what is pointed at lights up, and that is enough. */
  private ringPicked(): void {
    const selected = this.model?.selected ?? null;
    // One of the dead who is still carried has it round their grave, which came first.
    this.stage?.ring([...this.pickables.values()].find(({ target }) => isSameTarget(target, selected)) ?? null);
  }
}
