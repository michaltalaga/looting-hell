import type { Vector3 } from "../../space/vector3";
import type { SceneFighter } from "../campScene";
import type { Burials } from "../onFoot/home/burials";
import { graveAt, heapAt, theFence } from "../onFoot/inTheWay";
import type { Obstacle } from "../onFoot/wayRound";
import type { OpenGraves } from "../raising/openGraves";
import type { CampLook } from "../road/campLook";
import type { Cemetery as Laid, Marker } from "../road/cemetery";
import { headOf, markerOf, MARKERS } from "../road/cemetery";
import type { GraveWork } from "../road/graveWork";
import { FILLED, heapOf, isCovered, isHeaped } from "../road/graveWork";
import type { Standing } from "../road/ground";
import { groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { pointAt } from "../road/thing";
import type { CampModels } from "./campModels";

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

/** A grave among those alike: what it and its marker were put down as, and which of them it is. */
interface Copy {
  readonly of: string;
  readonly markedBy: string;
  readonly copy: number;
}

/** The earth beside a grave is in nobody's way while there is no more of it than this, from 0 to 1. */
const NO_HEAP = 0.3;

const FENCE = "cemetery fence";
const DUG_MARKER = "marker of grave ";
/** The names under which graves and what marks them are put down: all of a kind that are there already, one marker of each kind that stands ready, and the one on a grave dug before the player's eyes. */
const gravesName = (marker: Marker): string => `cemetery ${marker}`;
const markersName = (marker: Marker): string => `cemetery marker ${marker}`;
const readyName = (marker: Marker): string => `ready ${marker}`;
const markerName = (grave: number): string => `${DUG_MARKER}${grave}`;

/** The graves of the dead, in the order they died: each is there already, or dug and filled in before the player's eyes, as whoever is buried now is brought home. */
export class Cemetery {
  private readonly models: Pick<CampModels, "place" | "placeAll" | "show" | "isShown" | "keepOnly" | "outlineOf">;
  private readonly plan: RoadPlan;
  private readonly look: Pick<CampLook, "cemetery" | "markers">;
  private readonly dug: Pick<OpenGraves, "show" | "has" | "keepOnly" | "mounds" | "outlineOf">;
  /** How far the funerals are. */
  private readonly funerals: Pick<Burials, "graves" | "isBurying" | "isUnmarked" | "markerOut">;
  private dead: readonly SceneFighter[] = [];
  /** Where each of them lies, and what marks it. */
  private buried: readonly Buried[] = [];
  /** The graves that are there already, by who lies in them. */
  private graves: ReadonlyMap<string, Copy> = new Map();

  constructor(models: Cemetery["models"], plan: RoadPlan, look: Cemetery["look"], dug: Cemetery["dug"], funerals: Cemetery["funerals"]) {
    this.models = models;
    this.plan = plan;
    this.look = look;
    this.dug = dug;
    this.funerals = funerals;
  }

  /** Has one marker of each kind stand ready for whoever dies next. */
  putMarkersReady({ stock }: CampLook["cemeteryLife"]): void {
    for (const marker of MARKERS) this.models.place(readyName(marker), { ...this.onGround(stock[marker]), model: this.look.markers[marker] });
  }

  /** Where the dead lie, laid out for as many as there are. */
  private get laid(): Laid {
    return this.plan.graveyard.lay(this.dead.length);
  }

  /** These are dead from now on. */
  settle(dead: readonly SceneFighter[]): void {
    this.dead = dead;
  }

  /** Buries them, each where they stay however many follow, and says where each lies. Whoever is still on their way has nothing there yet but the grave dug for them, as far as it is. */
  bury(): readonly GravePlace[] {
    const { cemetery, markers } = this.look;
    const { graves, fence } = this.laid;
    const buried = this.buried = this.dead.flatMap((fighter, index) => {
      const at = graves[index];
      return at ? [{ id: fighter.id, index, at: this.onGround(at), marker: markerOf({ id: fighter.id, led: fighter.figure.leader, advances: fighter.advances }) }] : [];
    });
    this.models.placeAll(FENCE, { model: cemetery.fence, at: fence.map((at) => this.onGround(at)) });
    this.dig();
    const filled = buried.filter(({ index }) => isCovered(this.workAt(index)) && !this.dug.has(index));
    const kinds = MARKERS.map((marker) => ({ marker, of: gravesName(marker), markedBy: markersName(marker), alike: filled.filter((grave) => grave.marker === marker) }));
    for (const { marker, of, markedBy, alike } of kinds) {
      this.models.placeAll(of, { model: cemetery[marker], at: alike.map(({ at }) => at) });
      this.models.placeAll(markedBy, { model: markers[marker], at: alike.map(({ at }) => this.onGround(headOf(at))) });
    }
    this.graves = new Map(kinds.flatMap(({ of, markedBy, alike }) => alike.map(({ id }, copy) => [id, { of, markedBy, copy }])));
    return buried.map(({ id, at }) => ({ id, ground: pointAt(at, at.height) }));
  }

  /** How far to the left of the camp's middle the newest grave is, in metres. */
  get reachesLeft(): number {
    return -this.laid.newest.x;
  }

  /** Has the graves of the dead who are brought home be as they are by now, from bare ground on, as their models take a while to load. Those filled in before the player's eyes stay as they are. */
  dig(): void {
    this.dug.keepOnly((index) => index < this.dead.length);
    for (const { index, at, marker } of this.buried) {
      const work = this.workAt(index);
      if (work !== FILLED || this.dug.has(index)) this.dug.show(index, { at, mound: this.look.cemetery[marker], work });
    }
    this.mark();
  }

  /** The points of somebody's grave furthest out on every side, from when it is dug. */
  outlineOf(id: string): readonly Vector3[] {
    const grave = this.graves.get(id);
    if (grave) return [grave.of, grave.markedBy].flatMap((name) => this.models.outlineOf(name, grave.copy));
    const index = this.dead.findIndex((fighter) => fighter.id === id);
    return [...this.dug.outlineOf(index), ...(this.models.isShown(markerName(index)) ? this.models.outlineOf(markerName(index)) : [])];
  }

  /** Whether nobody is at work at the grave of one of the dead, or on their way to bury anybody: `buried` are those the player knows to lie there, or null if they have seen nothing yet. */
  isLeftAlone(id: string, buried: ReadonlySet<string> | null): boolean {
    const index = this.dead.findIndex((fighter) => fighter.id === id);
    const isAtRest = !this.funerals.isBurying && this.dead.every((one) => buried?.has(one.id) ?? true);
    return isAtRest && index >= 0 && this.workAt(index) === FILLED && !this.funerals.isUnmarked(index);
  }

  /** What all that is put down under that stands here now. */
  get names(): readonly string[] {
    const loneMarkers = [...MARKERS.map(readyName), ...this.buried.map(({ index }) => markerName(index))];
    return [FENCE, ...MARKERS.flatMap((marker) => [gravesName(marker), markersName(marker)]), ...this.dug.mounds, ...loneMarkers.filter((name) => this.models.isShown(name))];
  }

  /** Where nobody walks whatever they are like: over the graves, what is thrown out of them, and the fence. */
  get inTheWay(): readonly Obstacle[] {
    const { graveyard } = this.plan;
    const graves = this.dead.flatMap((_, index) => {
      const work = this.workAt(index);
      return work.dug > 0 ? [graveAt(graveyard.graveOf(index), isHeaped(work)), ...(heapOf(work) > NO_HEAP ? [heapAt(graveyard.graveOf(index))] : [])] : [];
    });
    return [...theFence(this.laid), ...graves];
  }

  /** Has what marks the graves dug here stand on them once somebody has set it up, and one of each kind stand ready but for the one that is out, wherever there is anything of a graveyard yet. */
  private mark(): void {
    const dug = this.buried.filter(({ index }) => this.dug.has(index));
    for (const { index, at, marker } of dug) {
      this.models.place(markerName(index), { ...this.onGround(headOf(at)), model: this.look.markers[marker] });
      this.models.show(markerName(index), !this.funerals.isUnmarked(index));
    }
    const isInUse = this.plan.graveyard.hasGate || this.dead.length > 0;
    for (const marker of MARKERS) this.models.show(readyName(marker), isInUse && marker !== this.funerals.markerOut);
    const names = dug.map(({ index }) => markerName(index));
    this.models.keepOnly((name) => !name.startsWith(DUG_MARKER) || names.includes(name));
  }

  /** How far the grave of one of the dead has got: whoever isn't still on their way there lies in theirs. */
  private workAt(grave: number): GraveWork {
    return this.funerals.graves.get(grave) ?? FILLED;
  }

  private onGround(at: Standing): Standing & { readonly height: number } {
    return { ...at, height: groundUnderfoot(this.plan, at) };
  }
}
