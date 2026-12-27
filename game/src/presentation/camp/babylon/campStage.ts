import type { Ray, Scene } from "@babylonjs/core";
import { Vector3 } from "@babylonjs/core";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import { apart } from "../../battle/room/lines";
import type { Room } from "../../battle/room/room";
import type { CampSceneModel, CampTarget, SceneBuilding, SceneFighter } from "../campScene";
import { borneAs } from "../onFoot/bearing";
import { Goings } from "../onFoot/goings";
import type { Brought, Hands } from "../onFoot/homecoming";
import { handsFor, Homecoming } from "../onFoot/homecoming";
import { backSince, fallenSince, isStillBrought, seenNow } from "../onFoot/fallen";
import { graveAt, heapAt, theFence, theStream, thingOf } from "../onFoot/inTheWay";
import { highUp } from "../onFoot/ladders";
import type { Stance } from "../onFoot/performer";
import { Rounds } from "../onFoot/rounds";
import { BY_STRETCHER, wayHome } from "../onFoot/routes";
import { isLow } from "../onFoot/upAndDown";
import type { Obstacle } from "../onFoot/wayRound";
import { anvilWork } from "../road/anvilWork";
import { arrangeBand, leastMissed } from "../road/arrangeBand";
import type { BandArrangement, Placement } from "../road/arrangeBand";
import { arrangeOthers, arrangeVillagers } from "../road/arrangeVillagers";
import { worksOf } from "../road/buildingWorks";
import type { CampFigure, CampLook } from "../road/campLook";
import type { Marker } from "../road/cemetery";
import { CEMETERY_GATE, graveOf, headOf, layCemetery, markerOf, MARKERS } from "../road/cemetery";
import { missionBoardOf } from "../road/gathering";
import type { Doing, Keeper, Ladder, Scenery } from "../road/gathering";
import type { GraveWork } from "../road/graveWork";
import { FILLED, heapOf, isCovered, isHeaped } from "../road/graveWork";
import type { GroundPoint, Standing } from "../road/ground";
import { poseShown } from "../road/poses";
import { headroomOver } from "../road/headroom";
import type { TallThing } from "../road/headroom";
import { GATE_FOOT } from "../road/roadPlan";
import type { RoadPlan } from "../road/roadPlan";
import type { SeenBand, Whereabouts } from "../road/whereabouts";
import { roomsOf } from "./bandRooms";
import { bearersSteps, walkerOf } from "./bandWalker";
import { CampBand, castAs } from "./campBand";
import type { CampDrawing, CampDrawingMaker, Ringed } from "./campDrawing";
import { CampModels, pointAt, SUNK } from "./campModels";
import type { Curtained } from "./curtain";
import { MissionSheets } from "./missionSheets";
import type { CampListener } from "../campMoments";
import { BuildingSites } from "./raising/buildingSites";
import type { Strike } from "./raising/construction";
import { OpenGraves } from "./raising/openGraves";
import { Onlooker } from "./onlooker";
import { RoadCamera } from "./roadCamera";
import type { PicturePart } from "./roadCamera";
import { groundBy, groundUnderfoot } from "./roadLand";
import { ThingRooms, WALKED_INTO } from "./thingRooms";

/** What somebody covers to the pointer, from the ground up: so tall, in metres, and this share of it wide. Whoever lies down covers their bed. */
const TAKES = { standing: { tall: 1.85, wide: 0.62 }, low: { tall: 1.25, wide: 0.62 }, lying: { tall: 1, wide: 1.5 } } as const;

/** Where a fighter or a villager is in the camp, and what they cover there to the pointer. */
export interface PersonsPlace {
  readonly id: string;
  /** What they are on, straight under them: the ground, a ladder's rung or a loft. */
  readonly ground: Vector3;
  /** How high over the camp's ground that is, in metres. */
  readonly climbed: number;
  /** How high over what they are on the bed they lie in is, in metres. */
  readonly raised: number;
  /** In metres, and as a share of that. */
  readonly tall: number;
  readonly wide: number;
}

export function placeOf({ id, x, z, pose, loft }: Stance & { readonly id: string }, plan: RoadPlan): PersonsPlace {
  const [climbed, raised] = loft ? [pose.raised, 0] : [0, pose.raised];
  const takes = raised > 0 ? TAKES.lying : isLow(pose) ? TAKES.low : TAKES.standing;
  return { id, ground: pointAt({ x, z }, groundUnderfoot(plan, { x, z }) + climbed), climbed, raised, ...takes };
}

/** Where one of the dead lies. */
export interface GravePlace {
  readonly id: string;
  /** The middle of the grave. */
  readonly ground: Vector3;
}

/** One of the dead in their grave, by its number: where that is, and what marks it. */
interface Buried extends Pick<GravePlace, "id"> {
  readonly index: number;
  readonly at: Standing & { readonly height: number };
  readonly marker: Marker;
}

/** Who comes home from a battle, by their ids, whoever of them `fell`, and who can carry them. */
interface ComingHome extends Omit<Hands, "areReady"> {
  readonly team: readonly string[];
  readonly fell: readonly Brought[];
}
const NOBODY: ComingHome = { team: [], fell: [], inHell: [], inCamp: [] };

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

/** Nobody comes nearer to the gate of Hell than on the road through it, this far to either side, in metres. */
const GATE_PASSED = 3.5;
/** A building's ladders are no further from its middle than this, in metres. */
const ITS_LADDERS = 4;
/** The earth beside a grave is in nobody's way while there is no more of it than this, from 0 to 1. */
const NO_HEAP = 0.3;

/** What is only there while somebody has a use for it, by the names it is put down under. */
const COMES_AND_GOES = /^(bed|work) /;
const DUG_MARKER = "marker of grave ";
/** The names under which what marks graves is put down: one of each kind that stands ready, all of a kind on the graves there already, and the one on a grave dug before the player's eyes. */
const readyName = (marker: Marker): string => `ready ${marker}`;
const markersName = (marker: Marker): string => `cemetery marker ${marker}`;
const markerName = (grave: number): string => `${DUG_MARKER}${grave}`;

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
  private readonly homecoming: Homecoming;
  private readonly rounds: Rounds;
  private readonly dug: OpenGraves;
  private readonly still: () => boolean;
  private readonly thingRooms: ThingRooms;
  /** Whether it is known how much room everything takes: nobody sets off before. */
  private isMeasured = false;
  private readonly stream = theStream();
  /** How everybody in the camp looks, by their ids; null for one with no figure. */
  private figures: ReadonlyMap<string, CampFigure | null> = new Map();
  /** Each of the dead's grave, by their ids: what it and its marker were put down as, and which of the graves of that kind it is. */
  private graves: ReadonlyMap<string, { readonly of: string; readonly markedBy: string; readonly copy: number }> = new Map();
  /** Those from elsewhere who have come to lend a hand, by their ids. */
  private others: readonly string[] = [];
  /** The dead, in the order they died. */
  private dead: readonly SceneFighter[] = [];
  /** Who looks after the wounded; null while nobody is hurt. */
  private carer: string | null = null;
  /** The villager the player is talking to. */
  private spokenTo: string | null = null;
  /** Who moved in the last update. */
  private walking: readonly string[] = [];
  private isPeopled = false;
  /** How the band is now, to be remembered once the player sees it; null before anybody has come. */
  private bandNow: SeenBand | null = null;
  /** The dead in their graves, in the order they died: where each lies and what marks it. */
  private buried: readonly Buried[] = [];
  /** Whether what stands still has changed since the drawing was told of it. */
  private stale = true;
  /** What the viewer goes over, not through. */
  private tall: readonly TallThing[] = [];

  constructor(scene: Scene, plan: RoadPlan, look: CampLook, library: ModelLibrary, drawn: CampDrawingMaker, whereabouts: Whereabouts, { changed, rested, hear, clear, still }: StageListener) {
    this.scene = scene;
    this.plan = plan;
    this.look = look;
    this.whereabouts = whereabouts;
    this.still = still;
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
    this.models = new CampModels(scene, library, this.drawing, restood, (at) => groundBy(plan, at));
    this.thingRooms = new ThingRooms(this.models, () => ["gate", "bridge", "cemetery gate", "cemetery fence", ...MARKERS.flatMap((marker) => [`cemetery ${marker}`, markersName(marker)]), ...this.dug.mounds, ...this.loneMarkers.filter((name) => this.models.isShown(name)), ...this.scenery.map(([name]) => name), ...this.plan.plots.flatMap(({ id }) => this.sites.namesOf(id))]);
    this.sites = new BuildingSites(this.models, whereabouts.buildings, {
      begin: () => hear({ type: "workBegins" }),
      ready: (id) => this.onlooker.watch(id, this.sites.cornersOf(id)),
      // Nobody is left up in what falls apart under them.
      waits: (id) => this.onlooker.isComing || this.isClimbed(id),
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
    this.band = new CampBand(scene, library, this.drawing, borneAs(look.markers));
    const hasReady = (id: string, moves: readonly string[], isInSight: boolean) => {
      const figure = this.figures.get(id);
      return this.isMeasured && (!figure || this.band.hasReady(figure, moves, isInSight));
    };
    this.goings = new Goings({
      walker: walkerOf(this.band, (id) => this.figures.get(id) ?? null),
      hasReady: (id, moves) => hasReady(id, moves, true),
      rooms: roomsOf(this.band, (id) => this.figures.get(id) ?? null),
      things: () => [...this.thingRooms.all, ...this.homecoming.rooms],
      fences: () => this.fences(),
      onLoft: (ladder) => this.onLoft(ladder),
    });
    this.homecoming = new Homecoming({
      plan,
      goings: this.goings,
      // Nobody sees them wait behind the gate of Hell.
      hasReady: (id, moves) => hasReady(id, moves, false),
      stepsOf: (id, bearer) => {
        const figure = this.figures.get(id);
        return figure ? bearersSteps(this.band, figure, bearer) : null;
      },
      // Those before them with a stretcher will have gone on by then.
      inTheWayOf: (id) => this.goings.inTheWayOf(id, BY_STRETCHER, this.thingRooms.all),
      markers: {
        stock: look.cemeteryLife.stock,
        hasReady: (id, moves, bears) => this.band.hasBorne(bears) && hasReady(id, moves, false),
        roomLeft: (id, left) => {
          const figure = this.figures.get(id);
          return figure ? this.band.laidDown.roomLeft(figure, left) : [];
        },
      },
      helpers: () => ({ priest: this.whoComesTo("bless"), gravedigger: this.whoComesTo("shovel"), carer: this.carer }),
    });
    this.rounds = new Rounds(this.goings, whereabouts.rounds, whereabouts.chance, (id) => this.homecoming.isBurying && [this.whoComesTo("bless"), this.whoComesTo("shovel")].includes(id));
    this.dug = new OpenGraves(this.models, look.cemetery, {
      strike: (strike) => {
        this.drawing.strike(strike.at, strike.wide);
        hear({ type: "pieceStrikes", way: strike.way, direction: strike.direction });
      },
      stir: () => this.drawing.stir(),
      filled: rested,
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
      case "fighter":
      case "villager":
        return this.band.roomOf(target.id);
      case "hire":
        return [];
    }
  }

  /** The same of the grave of one of the dead, from when it is dug. */
  graveOutlineOf(id: string): readonly Vector3[] {
    const grave = this.graves.get(id);
    if (grave) return [grave.of, grave.markedBy].flatMap((name) => this.models.outlineOf(name, grave.copy));
    const index = this.dead.findIndex((fighter) => fighter.id === id);
    return [...this.dug.outlineOf(index), ...(this.models.isShown(markerName(index)) ? this.models.outlineOf(markerName(index)) : [])];
  }

  /**
   * Finds everyone something to do, those who have it already the same, and says where. They go there on foot if the
   * player looks on, and are there at once otherwise, as they are when the camp is first peopled. But whoever has been in
   * a battle since the player saw them last comes home from it.
   */
  settle(model: CampSceneModel, isLookedAt: boolean): Bound {
    const { look, plan } = this;
    const lively = model.buildings.flatMap(({ id }) => {
      const plot = plan.plots.find((candidate) => candidate.id === id);
      const standing = this.sites.levelOf(id);
      return plot && standing > 0 ? [{ plot, level: standing, life: look.lifeAt(id), isWhole: this.sites.isWhole(id) }] : [];
    });
    const band = this.whereabouts.band = arrangeBand(model.band.map((fighter) => ({ ...fighter, leads: fighter.figure.leader })), look.gathering, lively, this.whereabouts.band);
    const residents = arrangeVillagers(look, { buildings: lively, cemetery: layCemetery(model.dead.length), bedsides: band.bedsides });
    this.carer = [...band.fighters, ...residents].find(({ doing }) => doing === "tend")?.id ?? null;
    this.figures = new Map([...[...model.band, ...model.dead].map((fighter) => [fighter.id, look.figureOf(fighter)] as const), ...[...residents.map(({ id }) => id), ...look.lendAHand].map((id) => [id, look.figureOf({ villagerId: id })] as const)]);
    this.dead = model.dead;
    this.spokenTo = model.selected?.kind === "villager" ? model.selected.id : null;
    const isWalkedTo = isLookedAt && this.isPeopled && !this.still();
    if (!isWalkedTo) this.homecoming.end();
    const were = isWalkedTo ? this.others : [];
    this.others = this.othersFor(this.comingHome(model, band, residents, isWalkedTo), residents, were);
    const villagers = [...residents, ...arrangeOthers(this.others)];
    const places = this.rounds.settle({ ...band, villagers });
    this.goings.settle(places, isWalkedTo ? look.gathering.hire : null);
    for (const id of this.others) if (!were.includes(id)) this.goings.putInPlace(id);
    this.isPeopled = true;
    this.bringHome(model, band, villagers, isWalkedTo);
    this.stand();
    return new Map([...places.fighters, ...places.villagers].map(({ id, x, z }) => [id, { x, z }]));
  }

  /**
   * Has everybody who went to a battle since the player saw the camp last come home from it: those on their feet walk, and
   * whoever fell is carried. Whoever is hurt or healed in the camp itself goes to their bed, or away from it, on their own feet.
   */
  private bringHome(model: CampSceneModel, arrangement: BandArrangement, villagers: readonly Placement[], isInCamp: boolean): void {
    this.homecoming.keepOnly((brought) => isStillBrought(brought, model, arrangement), (id) => this.canCarry(id, model));
    const { team, fell, ...hands } = this.comingHome(model, arrangement, villagers, isInCamp);
    this.bandNow = seenNow(model);
    this.homecoming.bring(fell, { ...hands, areReady: !isInCamp });
    const walk = team.filter((id) => !fell.some((brought) => brought.id === id) && !this.homecoming.isBusy(id));
    this.goings.comeIn(arrangement.fighters.filter(({ id }) => walk.includes(id)).map(({ id }) => id), (nth) => wayHome(this.plan, nth));
  }

  /**
   * Who comes home from a battle since the player saw the camp last, whoever of them fell, and who can carry those: some
   * who went, and in the camp first the rest of the band, then villagers, who expect them at the gate of Hell.
   */
  private comingHome(model: CampSceneModel, arrangement: BandArrangement, villagers: readonly Placement[], isInCamp: boolean): ComingHome {
    const before = this.whereabouts.seen;
    if (!before || this.still()) return NOBODY;
    const team = isInCamp ? [] : backSince(before, model);
    const fighters = leastMissed(arrangement.fighters);
    const handsOf = (people: readonly Placement[]) => people.map(({ id }) => id).filter((id) => this.canCarry(id, model) && !this.homecoming.isBusy(id));
    return {
      team,
      fell: fallenSince(before.fallen, model, arrangement).filter((brought) => (!isInCamp || "grave" in brought) && !this.homecoming.isCarried(brought.id)),
      inHell: handsOf(fighters.filter(({ id }) => team.includes(id))),
      inCamp: handsOf([...fighters.filter(({ id }) => !team.includes(id)), ...villagers]),
    };
  }

  private canCarry(id: string, { band }: CampSceneModel): boolean {
    return this.figures.get(id)?.campClips != null && (this.look.villager(id)?.lendsAHand ?? band.some((fighter) => fighter.id === id && !fighter.recovering));
  }

  /** Who has to come from elsewhere, as there are too few hands in the band and the camp to carry all who fell at once, besides those who `were` here already and have yet to leave. */
  private othersFor({ fell, inHell, inCamp }: ComingHome, residents: readonly Placement[], were: readonly string[]): readonly string[] {
    const live = new Set(residents.map(({ id }) => id));
    const stay = were.filter((id) => !live.has(id) && (this.homecoming.isBusy(id) || !this.goings.isInPlace(id)));
    const free = stay.filter((id) => !this.homecoming.isBusy(id));
    const missing = Math.max(0, handsFor(fell.length) - inHell.length - inCamp.length - free.length);
    const atHome = this.look.lendAHand.filter((id) => !live.has(id) && !stay.includes(id) && this.figures.get(id)?.campClips != null);
    return [...stay, ...atHome.slice(0, missing)];
  }

  /** What a villager can be asked to do: nothing of whoever digs the graves, as those stay. */
  thingsToDo(id: string): readonly Doing[] {
    return id === this.whoComesTo("shovel") ? [] : this.rounds.thingsToDo(id);
  }

  /** Has a villager go and do that at once, or everything they do; says whether they are free to. */
  ask(id: string, what: Doing | "everything"): boolean {
    return this.rounds.ask(id, what);
  }

  /** Who does this at funerals here; null where nobody can be seen to. */
  private whoComesTo(does: Keeper["atFunerals"]): string | null {
    const { gate, graveside } = this.look.cemeteryLife;
    return [...gate, ...graveside].find(({ atFunerals, villager }) => atFunerals === does && this.figures.get(villager))?.villager ?? null;
  }

  /** Where everybody is now, and how much of the picture they take there. */
  get places(): readonly PersonsPlace[] {
    return [...this.figures.keys()].flatMap((id) => this.placeNow(id));
  }

  /** The same of those who moved in the last update. */
  get walkers(): readonly PersonsPlace[] {
    return this.walking.flatMap((id) => this.placeNow(id));
  }

  /** Buries the dead, each where they stay however many follow, and says where each lies. Whoever is still on their way has nothing there yet but the grave dug for them, as far as it is. */
  bury({ cemetery, markers }: CampLook): readonly GravePlace[] {
    const { graves, fence, newest } = layCemetery(this.dead.length);
    const buried = this.buried = this.dead.flatMap((fighter, index) => {
      const at = graves[index];
      return at ? [{ id: fighter.id, index, at: this.onGround(at), marker: markerOf({ id: fighter.id, led: fighter.figure.leader, advances: fighter.advances }) }] : [];
    });
    this.models.placeAll("cemetery fence", { model: cemetery.fence, at: fence.map((at) => this.onGround(at)) });
    this.dig();
    const filled = buried.filter(({ index }) => isCovered(this.workAt(index)) && !this.dug.has(index));
    const kinds = MARKERS.map((marker) => ({ marker, of: `cemetery ${marker}`, markedBy: markersName(marker), alike: filled.filter((grave) => grave.marker === marker) }));
    for (const { marker, of, markedBy, alike } of kinds) {
      this.models.placeAll(of, { model: cemetery[marker], at: alike.map(({ at }) => at) });
      this.models.placeAll(markedBy, { model: markers[marker], at: alike.map(({ at }) => this.onGround(headOf(at))) });
    }
    this.graves = new Map(kinds.flatMap(({ of, markedBy, alike }) => alike.map(({ id }, copy) => [id, { of, markedBy, copy }])));
    this.camera.reachLeft(-newest.x);
    return buried.map(({ id, at }) => ({ id, ground: pointAt(at, at.height) }));
  }

  /** Has the graves of the dead who are brought home be as they are by now, from bare ground on, as their models take a while to load. Those filled in before the player's eyes stay as they are. */
  private dig(): void {
    const { cemetery } = this.look;
    this.dug.keepOnly((index) => index < this.dead.length);
    for (const { index, at, marker } of this.buried) {
      const work = this.workAt(index);
      if (work !== FILLED || this.dug.has(index)) this.dug.show(index, { at, mound: cemetery[marker], work });
    }
    this.mark();
  }

  /** Has what marks the graves dug here stand on them once somebody has set it up, and one of each kind stand ready but for the one that is out. */
  private mark(): void {
    const dug = this.buried.filter(({ index }) => this.dug.has(index));
    for (const { index, at, marker } of dug) {
      this.models.place(markerName(index), { ...this.onGround(headOf(at)), model: this.look.markers[marker] });
      this.models.show(markerName(index), !this.homecoming.isUnmarked(index));
    }
    for (const marker of MARKERS) this.models.show(readyName(marker), marker !== this.homecoming.markerOut);
    const names = dug.map(({ index }) => markerName(index));
    this.models.keepOnly((name) => !name.startsWith(DUG_MARKER) || names.includes(name));
  }

  /** What those markers are put down under that stand each on its own: those that stand ready, and those on the graves dug here. */
  private get loneMarkers(): readonly string[] {
    return [...MARKERS.map(readyName), ...this.buried.map(({ index }) => markerName(index))];
  }

  /** How far the grave of one of the dead has got: whoever isn't still on their way there lies in theirs. */
  private workAt(grave: number): GraveWork {
    return this.homecoming.graves.get(grave) ?? FILLED;
  }

  private onGround(at: Standing): Standing & { readonly height: number } {
    return { ...at, height: groundUnderfoot(this.plan, at) };
  }

  /** Whether somebody is on their way home, carried. */
  isCarried(id: string): boolean {
    return this.homecoming.isCarried(id);
  }

  /** Draws a ring round what is picked, and no other. */
  ring(picked: Ringed | null): void {
    this.drawing.ring(picked, null);
  }

  /** Moves everything on by so many seconds; says whether the viewer moved. `seen`: whether the player sees it, as building waits for that. */
  update(seconds: number, aspect: number, seen: boolean): boolean {
    if (seen) this.whereabouts.seen = this.bandNow;
    const moved = this.camera.update(seconds, aspect);
    this.sites.update(seen ? seconds : 0);
    this.onlooker.update(seconds);
    // Those on their way go round whatever has come to stand there, such as a building that goes up.
    const newlyTaken = this.thingRooms.measureNext();
    if (newlyTaken) this.goings.standsInTheWay(newlyTaken);
    this.isMeasured = newlyTaken === null;
    this.goOnHome(seconds, seen);
    if (seen && !this.still()) this.rounds.pass(seconds, this.spokenTo);
    this.goings.pass(seconds);
    const wereWalking = this.walking;
    this.walking = [...this.figures.keys()].filter((id) => this.isOnTheMove(id));
    if (this.walking.length > 0 || wereWalking.length > 0) this.stand();
    this.band.update(seconds);
    this.moveEarth();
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

  /** Has those who are brought home, and the graves dug for them, go on by so many seconds. The player isn't kept from the camp for them: what they take is made ready once it is seen. */
  private goOnHome(seconds: number, seen: boolean): void {
    const wasGoingOn = this.homecoming.isGoingOn;
    if (seen) this.homecoming.pass(seconds);
    if (wasGoingOn) this.dig();
  }

  /** Moves the earth of the graves along with the spade, once whoever holds it is where they are now. */
  private moveEarth(): void {
    const gravedigger = this.whoComesTo("shovel");
    this.dug.update(gravedigger === null ? null : this.band.endOfHeld(gravedigger));
    const openings = this.dug.openings();
    if (openings) this.drawing.openGround(openings);
  }

  /** Whether anybody is still up on this building. */
  private isClimbed(building: string): boolean {
    const plot = this.plan.plots.find(({ id }) => id === building);
    return plot !== undefined && this.goings.isAnybodyUp(plot, ITS_LADDERS);
  }

  /** The room that all takes that stands on a building's loft. */
  private onLoft(ladder: Ladder): readonly Room[] {
    const plot = this.plan.plots.find((candidate) => apart(candidate, ladder) < ITS_LADDERS);
    return (plot ? this.sites.namesOf(plot.id) : []).map((name) => this.models.roomOf(name, WALKED_INTO, groundUnderfoot(this.plan, ladder) + highUp(ladder)));
  }

  private isOnTheMove(id: string): boolean {
    return this.goings.isOnTheMove(id) || this.homecoming.stanceOf(id) !== null || this.homecoming.digs(id) !== null || this.homecoming.leftBy(id) !== null;
  }

  /** How somebody is now; the dead are only seen while they are carried. */
  private stanceOf(id: string): Stance | null {
    const stance = this.goings.stanceOf(id) ?? this.homecoming.stanceOf(id);
    const [digs, left] = [this.homecoming.digs(id), this.homecoming.leftBy(id)];
    return stance && { ...stance, ...(digs && { pose: { ...stance.pose, ...digs } }), ...(left && { left }) };
  }

  private placeNow(id: string): readonly PersonsPlace[] {
    const stance = this.stanceOf(id);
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

  /** Has everybody, the stretchers, the beds and what is beaten on the anvils where they are now. */
  private stand(): void {
    const cast = [...this.figures].flatMap(([id, figure]) => {
      const stance = this.stanceOf(id);
      return figure && stance ? [{ id, figure, ...castAs(stance, (at) => groundUnderfoot(this.plan, at)), flows: this.isOnTheMove(id) }] : [];
    });
    const { stretcher, rope } = this.look.models;
    this.band.show(cast, this.homecoming.litters.map((litter) => ({ ...litter, model: stretcher, rope, height: groundUnderfoot(this.plan, litter.at) })));
    const beds = new Map(this.goings.bedsOut.filter((bed) => !this.homecoming.isBed(bed)).map((bed) => [`bed ${bed.x.toFixed(2)} ${bed.z.toFixed(2)}`, bed]));
    for (const [name, bed] of beds) this.models.place(name, { ...bed, model: this.look.models.bed, height: groundUnderfoot(this.plan, bed) });
    const work = new Map<string, NonNullable<ReturnType<typeof anvilWork>>>(cast.flatMap(({ figure, pose, flows, ...hammerer }) => {
      const { iron } = poseShown(pose, figure);
      const piece = iron && !flows ? anvilWork(hammerer, iron, this.look, this.whereabouts.chance) : null;
      return piece ? [[`work ${hammerer.id}`, piece] as const] : [];
    }));
    // It lies on something, so it doesn't sink into the ground as what stands there does.
    for (const [name, piece] of work) this.models.place(name, { ...piece, height: piece.height + SUNK });
    this.models.keepOnly((name) => !COMES_AND_GOES.test(name) || beds.has(name) || work.has(name));
  }

  /** Where nobody walks whatever they are like: into the stream, and over the graves and the cemetery's fence. */
  private fences(): readonly Obstacle[] {
    return [...this.stream, ...theFence(layCemetery(this.dead.length).walls), ...this.gravesInTheWay()];
  }

  /** The name the board of missions is put down under; null where there is none. */
  private get boardName(): string | null {
    const board = missionBoardOf(this.look.gathering);
    return this.scenery.find(([, thing]) => thing === board)?.[0] ?? null;
  }

  private gravesInTheWay(): readonly Obstacle[] {
    return this.dead.flatMap((_, index) => {
      const work = this.workAt(index);
      return work.dug > 0 ? [graveAt(graveOf(index), isHeaped(work)), ...(heapOf(work) > NO_HEAP ? [heapAt(graveOf(index))] : [])] : [];
    });
  }

  /** What stands where the band gathers and along the road, by the names it is put down under. */
  private get scenery(): readonly (readonly [name: string, thing: Scenery])[] {
    return [...this.look.gathering.scenery, ...this.look.roadside].map((thing, index) => [`scenery ${index}`, thing]);
  }

  /** Puts down what every camp has and what stands where this band gathers. */
  private furnish({ models, cemetery, markers, cemeteryLife: { stock }, sceneryModel }: CampLook): void {
    const { gate, throat } = this.plan;
    this.models.place("gate", { ...gate, model: models.gate, height: this.plan.heightAt(gate), passed: { from: throat, to: { x: gate.x, z: GATE_FOOT }, clear: GATE_PASSED } });
    this.models.place("bridge", { ...this.plan.bridge, model: models.bridge, height: 0 });
    this.models.place("cemetery gate", { ...CEMETERY_GATE, model: cemetery.gate, height: groundUnderfoot(this.plan, CEMETERY_GATE) });
    for (const marker of MARKERS) this.models.place(readyName(marker), { ...this.onGround(stock[marker]), model: markers[marker] });
    for (const [name, { model, x, z, turn, scale }] of this.scenery) this.models.place(name, { x, z, turn, ...(scale === undefined ? {} : { scale }), model: sceneryModel(model), height: groundUnderfoot(this.plan, { x, z }) });
  }
}
