import type { Ray, Scene } from "@babylonjs/core";
import { Vector3 } from "@babylonjs/core";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { CampSceneModel, CampTarget, SceneBuilding, SceneFighter } from "../campScene";
import { Goings } from "../onFoot/goings";
import { theStream, thingOf } from "../onFoot/inTheWay";
import type { Stance } from "../onFoot/performer";
import { isLow } from "../onFoot/upAndDown";
import type { Obstacle } from "../onFoot/wayRound";
import { arrangeBand } from "../road/arrangeBand";
import { arrangeVillagers } from "../road/arrangeVillagers";
import { worksOf } from "../road/buildingWorks";
import type { CampFigure, CampLook } from "../road/campLook";
import { CEMETERY_GATE, layCemetery, markerOf, MARKERS } from "../road/cemetery";
import { missionBoardOf } from "../road/gathering";
import type { Scenery } from "../road/gathering";
import type { GroundPoint, Standing } from "../road/ground";
import { headroomOver } from "../road/headroom";
import type { TallThing } from "../road/headroom";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import { walkerOf } from "./bandWalker";
import { CampBand } from "./campBand";
import type { CampDrawing, CampDrawingMaker, Ringed } from "./campDrawing";
import { CampModels, pointAt } from "./campModels";
import type { Curtained } from "./curtain";
import { MissionSheets } from "./missionSheets";
import type { CampListener } from "../campMoments";
import { BuildingSites } from "./raising/buildingSites";
import type { Strike } from "./raising/construction";
import { Onlooker } from "./onlooker";
import { RoadCamera } from "./roadCamera";
import type { PicturePart } from "./roadCamera";
import { groundUnderfoot } from "./roadLand";

/** What somebody covers to the pointer, from the ground up: so tall, in metres, and this share of it wide. Whoever lies down covers their bed. */
const TAKES = { standing: { tall: 1.85, wide: 0.62 }, low: { tall: 1.25, wide: 0.62 }, lying: { tall: 1, wide: 1.5 } } as const;
/** So many of one figure may be on the move at once with each move flowing into the next; the moves of any more change at once. */
const FLOWING = 8;

/** Where a fighter or a villager is in the camp, and what they cover there to the pointer. */
export interface PersonsPlace {
  readonly id: string;
  readonly ground: Vector3;
  /** How high over the ground what they are on is, such as a bed, in metres. */
  readonly raised: number;
  /** In metres, and as a share of that. */
  readonly tall: number;
  readonly wide: number;
}

export function placeOf({ id, x, z, pose }: Stance & { readonly id: string }, plan: RoadPlan): PersonsPlace {
  const takes = pose.raised > 0 ? TAKES.lying : isLow(pose) ? TAKES.low : TAKES.standing;
  return { id, ground: pointAt({ x, z }, groundUnderfoot(plan, { x, z })), raised: pose.raised, ...takes };
}

/** Where one of the dead lies. */
export interface GravePlace {
  readonly id: string;
  /** The middle of the grave. */
  readonly ground: Vector3;
}

/** Where everybody is bound, by their ids: where they belong, whether or not they are there yet. */
export type Bound = ReadonlyMap<string, GroundPoint>;

/** Told what goes on in a camp. */
export interface StageListener {
  /** Something else stands there now. */
  readonly changed: () => void;
  /** Work on a building has come to its end: people take up their places at it. */
  readonly rested: () => void;
  readonly hear: CampListener;
  /** The part of the picture that nothing is laid over now. */
  readonly clear: () => PicturePart;
  /** Whether the player would rather see nothing move that needn't. */
  readonly still: () => boolean;
}

/** What is set down by hand, hung up or lit raises no dust; whatever falls does. */
const DUSTY: ReadonlySet<Strike["way"]> = new Set(["rise", "stand", "lower"]);
const raisesDust = ({ way, direction }: Strike) => (direction === "up" ? DUSTY.has(way) : way !== "kindle");

/** A camp laid out one way: what stands where in it, who does what, and the viewer. How all that looks is its drawing's. */
export class CampStage implements Curtained {
  readonly plan: RoadPlan;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly sites: BuildingSites;
  readonly band: CampBand;
  /** The missions' sheets, on the board where the band gathers; null where there is none. */
  readonly sheets: MissionSheets | null;
  private readonly scene: Scene;
  private readonly drawing: CampDrawing;
  private readonly look: CampLook;
  private readonly whereabouts: Whereabouts;
  private readonly onlooker: Onlooker;
  private readonly goings: Goings;
  private readonly stream = theStream();
  /** How everybody in the camp looks, by their ids; null for one with no figure. */
  private figures: ReadonlyMap<string, CampFigure | null> = new Map();
  /** Each of the dead's grave, by their ids: what it was put down as, and which of the graves of that kind it is. */
  private graves: ReadonlyMap<string, { readonly of: string; readonly copy: number }> = new Map();
  /** Who moved in the last update. */
  private walking: readonly string[] = [];
  private isPeopled = false;
  /** Whether what stands still has changed since the drawing was told of it. */
  private stale = true;
  /** What the viewer goes over, not through. */
  private tall: readonly TallThing[] = [];

  constructor(scene: Scene, plan: RoadPlan, look: CampLook, library: ModelLibrary, drawn: CampDrawingMaker, whereabouts: Whereabouts, { changed, rested, hear, clear, still }: StageListener) {
    this.scene = scene;
    this.plan = plan;
    this.look = look;
    this.whereabouts = whereabouts;
    this.camera = new RoadCamera(scene, plan, whereabouts, (at) => headroomOver(this.tall, at));
    this.onlooker = new Onlooker(this.camera, clear);
    const { throat } = plan;
    const { lamp } = look.gathering;
    this.drawing = drawn(scene, {
      plan,
      lamp: pointAt(lamp, plan.heightAt(lamp) + lamp.high),
      throat: pointAt(throat, plan.heightAt(throat)),
      viewer: this.camera.camera,
    });
    const restood = () => {
      this.stale = true;
      changed();
    };
    this.models = new CampModels(scene, library, this.drawing, restood);
    this.sites = new BuildingSites(this.models, whereabouts.buildings, {
      begin: () => hear({ type: "workBegins" }),
      ready: (id) => this.onlooker.watch(id, this.sites.cornersOf(id)),
      waits: () => this.onlooker.isComing,
      strike: (strike) => {
        if (raisesDust(strike)) this.drawing.strike(strike.at, strike.wide);
        hear({ type: "pieceStrikes", way: strike.way, direction: strike.direction });
      },
      stir: () => this.drawing.stir(),
      rest: (id, raised) => {
        this.onlooker.done(id);
        rested();
        if (raised) hear({ type: "buildingRaised" });
      },
    }, still);
    this.band = new CampBand(scene, library, this.drawing, FLOWING);
    this.goings = new Goings({
      walker: walkerOf(this.band, (id) => this.figures.get(id) ?? null),
      hasReady: (id, moves) => {
        const figure = this.figures.get(id);
        return !figure || this.band.hasReady(figure, moves);
      },
      inTheWay: () => this.inTheWay(),
    });
    const board = missionBoardOf(look.gathering);
    this.sheets = board ? new MissionSheets(scene, this.drawing, board, groundUnderfoot(plan, board), restood) : null;
    this.furnish(look);
  }

  get loading(): boolean {
    return this.models.loading || this.band.loading;
  }

  isReady(): boolean {
    return this.drawing.isReady();
  }

  /** Puts every building on its plot as it is now, those that changed built or torn down for the player to see. */
  build(buildings: readonly SceneBuilding[]): void {
    for (const building of buildings) {
      const plot = this.plan.plots.find(({ id }) => id === building.id);
      if (plot) this.sites.show(building.id, worksOf(this.look, building), { x: plot.x, z: plot.z, turn: plot.turn, scale: plot.scale, height: this.plan.heightAt(plot) });
    }
  }

  /** Whether a thing lights up once it is picked or pointed at. Not a building while it is put up, as the light would lie on the air where the rest of it is to be, nor while the viewer takes in what has been. */
  lightsUp(target: CampTarget): boolean {
    return target.kind !== "building" || (this.sites.isWhole(target.id) && !this.onlooker.isWatching);
  }

  /** The points of a thing furthest out on every side: what it covers, from wherever it is seen. None until it is drawn, and for what is a mark on the picture alone. */
  outlineOf(target: CampTarget): readonly Vector3[] {
    switch (target.kind) {
      case "building":
        return this.sites.outlineOf(target.id);
      case "missions":
        return this.boardName === null ? [] : this.models.outlineOf(this.boardName);
      case "fighter": {
        const grave = this.graves.get(target.id);
        return grave ? this.models.outlineOf(grave.of, grave.copy) : this.band.roomOf(target.id);
      }
      case "villager":
        return this.band.roomOf(target.id);
      case "hire":
        return [];
    }
  }

  /**
   * Finds everyone something to do, those who have it already the same, and says where. They go there on foot if the
   * player looks on, and are there at once otherwise, as they are when the camp is first peopled.
   */
  settle(model: CampSceneModel, isLookedAt: boolean): Bound {
    const { look, plan } = this;
    const lively = model.buildings.flatMap(({ id }) => {
      const plot = plan.plots.find((candidate) => candidate.id === id);
      const standing = this.sites.levelOf(id);
      return plot && standing > 0 ? [{ plot, level: standing, life: look.lifeAt(id) }] : [];
    });
    const band = this.whereabouts.band = arrangeBand(model.band.map((fighter) => ({ ...fighter, leads: fighter.figure.leader })), look.gathering, lively, this.whereabouts.band);
    const villagers = arrangeVillagers(look, { buildings: lively, cemetery: layCemetery(model.dead.length), bedside: band.bedside });
    this.figures = new Map([...model.band.map((fighter) => [fighter.id, look.figureOf(fighter)] as const), ...villagers.map(({ id }) => [id, look.figureOf({ villagerId: id })] as const)]);
    this.goings.settle({ ...band, villagers }, isLookedAt && this.isPeopled ? look.gathering.hire : null);
    this.isPeopled = true;
    this.stand();
    return new Map([...band.fighters, ...villagers].map(({ id, x, z }) => [id, { x, z }]));
  }

  /** Where everybody is now, and how much of the picture they take there. */
  get places(): readonly PersonsPlace[] {
    return [...this.figures.keys()].flatMap((id) => this.placeNow(id));
  }

  /** The same of those who moved in the last update. */
  get walkers(): readonly PersonsPlace[] {
    return this.walking.flatMap((id) => this.placeNow(id));
  }

  /** Buries the dead, each where they stay however many follow, and says where each lies. */
  bury(dead: readonly SceneFighter[], { cemetery }: CampLook): readonly GravePlace[] {
    const { graves, open, fence, newest } = layCemetery(dead.length);
    const on = (at: Standing) => ({ ...at, height: groundUnderfoot(this.plan, at) });
    const buried = dead.flatMap((fighter, index) => {
      const at = graves[index];
      return at ? [{ id: fighter.id, at: on(at), marker: markerOf({ id: fighter.id, led: fighter.figure.leader, advances: fighter.advances }) }] : [];
    });
    this.models.placeAll("cemetery fence", { model: cemetery.fence, at: fence.map(on) });
    this.models.placeAll("cemetery open grave", { model: cemetery.open, at: open ? [on(open)] : [] });
    const kinds = MARKERS.map((marker) => ({ of: `cemetery ${marker}`, model: cemetery[marker], alike: buried.filter((grave) => grave.marker === marker) }));
    for (const { of, model, alike } of kinds) this.models.placeAll(of, { model, at: alike.map(({ at }) => at) });
    this.graves = new Map(kinds.flatMap(({ of, alike }) => alike.map(({ id }, copy) => [id, { of, copy }])));
    this.camera.reachLeft(-newest.x);
    return buried.map(({ id, at }) => ({ id, ground: pointAt(at, at.height) }));
  }

  /** Draws a ring round what is picked, and no other. */
  ring(picked: Ringed | null): void {
    this.drawing.ring(picked, null);
  }

  /** Moves everything on by so many seconds; says whether the viewer moved. `seen`: whether the player sees it, as building waits for that. */
  update(seconds: number, aspect: number, seen: boolean): boolean {
    const moved = this.camera.update(seconds, aspect);
    this.sites.update(seen ? seconds : 0);
    this.onlooker.update(seconds);
    this.goings.pass(seconds);
    const wereWalking = this.walking;
    this.walking = [...this.figures.keys()].filter((id) => this.goings.isOnTheMove(id));
    if (this.walking.length > 0 || wereWalking.length > 0) this.stand();
    this.band.update(seconds);
    // Once for everything that came since the last frame: while the camp loads, that is many things.
    if (this.stale) {
      this.drawing.stand(this.models.drawn, this.sheets?.meshes ?? []);
      this.tall = this.tallThings();
      this.camera.stand();
    }
    this.stale = false;
    this.drawing.update(seconds);
    return moved;
  }

  draw(): void {
    this.drawing.draw(this.band);
  }

  private placeNow(id: string): readonly PersonsPlace[] {
    const stance = this.goings.stanceOf(id);
    return stance ? [placeOf({ ...stance, id }, this.plan)] : [];
  }

  /** What the viewer looking this way sees first of what stands in the camp and of the ground, and where; null for the sky. */
  firstSeen(way: Ray): Vector3 | null {
    // Copies of one model stand elsewhere than their mesh says; they are the cemetery's fences and graves, low enough to look at the ground there.
    const drawn = new Set(this.models.drawn.filter((mesh) => !mesh.hasThinInstances));
    const met = this.scene.pickWithRay(way, (mesh) => drawn.has(mesh))?.pickedPoint;
    const spots = [met, this.camera.groundMet(way)].filter((spot): spot is Vector3 => Boolean(spot));
    return spots.toSorted((one, other) => Vector3.Distance(one, way.origin) - Vector3.Distance(other, way.origin))[0] ?? null;
  }

  private tallThings(): readonly TallThing[] {
    return [
      ...this.scenery.map(([name, thing]) => ({ room: thingOf(this.models.cornersOf(name), thing), top: this.models.topOf(name) ?? 0 })),
      ...this.plan.plots.map((plot) => ({ room: thingOf(this.sites.cornersOf(plot.id), plot), top: this.sites.topOf(plot.id) ?? 0 })),
    ];
  }

  /** Has everybody, and the beds, where they are now. */
  private stand(): void {
    this.band.show([...this.figures].flatMap(([id, figure]) => {
      const stance = this.goings.stanceOf(id);
      if (!figure || !stance) return [];
      const { x, z, turn, pose } = stance;
      return [{ id, figure, x, z, turn, pose, flows: this.goings.isOnTheMove(id), height: groundUnderfoot(this.plan, stance) }];
    }));
    const beds = new Map(this.goings.bedsOut.map((bed) => [`bed ${bed.x.toFixed(2)} ${bed.z.toFixed(2)}`, bed]));
    for (const [name, bed] of beds) this.models.place(name, { ...bed, model: this.look.models.bed, height: groundUnderfoot(this.plan, bed) });
    this.models.keepOnly((name) => !name.startsWith("bed ") || beds.has(name));
  }

  /** What stands about the camp, and the stream. */
  private inTheWay(): readonly Obstacle[] {
    return [
      ...this.stream,
      ...this.scenery.flatMap(([name, thing]) => thingOf(this.models.cornersOf(name), thing)),
      ...this.plan.plots.flatMap((plot) => thingOf(this.sites.cornersOf(plot.id), plot)),
    ];
  }

  /** The name the board of missions is put down under; null where there is none. */
  private get boardName(): string | null {
    const board = missionBoardOf(this.look.gathering);
    return this.scenery.find(([, thing]) => thing === board)?.[0] ?? null;
  }

  /** What stands where the band gathers and along the road, by the names it is put down under. */
  private get scenery(): readonly (readonly [name: string, thing: Scenery])[] {
    return [...this.look.gathering.scenery, ...this.look.roadside].map((thing, index) => [`scenery ${index}`, thing]);
  }

  /** Puts down what every camp has and what stands where this band gathers. */
  private furnish({ models, cemetery, sceneryModel }: CampLook): void {
    const { gate } = this.plan;
    this.models.place("gate", { ...gate, model: models.gate, height: this.plan.heightAt(gate) });
    this.models.place("bridge", { ...this.plan.bridge, model: models.bridge, height: 0 });
    this.models.place("cemetery gate", { ...CEMETERY_GATE, model: cemetery.gate, height: groundUnderfoot(this.plan, CEMETERY_GATE) });
    for (const [name, { model, x, z, turn, scale }] of this.scenery) this.models.place(name, { x, z, turn, ...(scale === undefined ? {} : { scale }), model: sceneryModel(model), height: groundUnderfoot(this.plan, { x, z }) });
  }
}
