import type { Room } from "../../battle/room/room";
import { roomOfFaces } from "../../battle/room/room";
import type { Standing, ThingEngine, ThingModel } from "../../engine/thingEngine";
import type { Box } from "../../space/box";
import { boxOf } from "../../space/box";
import type { Matrix } from "../../space/matrix";
import { spotIn } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { GroundPoint } from "../road/ground";
import type { Thing, Things } from "../road/thing";
import { placeMatrix, scaleFor } from "../road/thing";
import { furthestOut } from "./outline";
import { boxIn, PartThere } from "./partThere";

/** Whatever of a thing lies no higher over the ground than this, in metres, is stepped over: a threshold, trodden straw. */
const STEPPED_OVER = 0.12;

/** One of many things of a model: where it stands, and its points furthest out, in the world, found once they are asked for. */
interface Copy {
  readonly at: Matrix;
  outline: readonly Vector3[] | null;
}

/** A thing in the camp, or many of one model, by what it was asked for as. */
interface Placed {
  readonly key: string;
  isSeen: boolean;
  /** Its model, and what draws it, once that has loaded. */
  model: ThingModel | null;
  standing: Standing | null;
  /** Its model's parts as they stand, those of each of many; null until its model has loaded, and none if it couldn't be. */
  parts: readonly PartThere[] | null;
  /** Each of many; none for one thing. */
  readonly copies: readonly Copy[];
  /** Its highest point, in the world: the ground until its model has loaded. */
  top: number;
  /** Its points furthest out, in the world, or as their model has them for many, found once they are asked for. */
  outline: readonly Vector3[] | null;
  /** Where people come near it, for a thing far larger than that. */
  readonly passed: Thing["passed"];
  readonly steppedOver: number;
  /** The room it takes, in pieces so large, found once it is asked for. */
  readonly rooms: Map<string, Room>;
}

/** What stands still in the camp: buildings, scenery, beds. */
export class CampModels {
  private readonly engine: ThingEngine;
  private readonly changed: () => void;
  private readonly underfoot: (at: GroundPoint) => number;
  private readonly things = new Map<string, Placed>();
  private readonly loads = new Set<Promise<void>>();

  /** `changed`: called whenever what stands in the camp has changed. `underfoot`: how high the ground is that people walk on by a thing, a bridge's deck too. */
  constructor(engine: ThingEngine, changed: () => void, underfoot: (at: GroundPoint) => number) {
    this.engine = engine;
    this.changed = changed;
    this.underfoot = underfoot;
  }

  /** Puts a thing down under this name, in place of what stood there; the same thing again changes nothing. */
  place(name: string, thing: Thing): void {
    this.put(name, thing, (placed, model) => {
      const at = placeMatrix({ ...thing, scale: thing.fits ? scaleFor(thing.fits, sizeOf(model)) : thing.scale });
      const standing = model.stand(name, at);
      placed.parts = partsAt(model, at, standing);
      return standing;
    });
  }

  /** Puts down many things of one model under this name, drawn in one go however many they are, in place of what stood there. */
  placeAll(name: string, things: Things): void {
    if (things.at.length === 0) return this.remove(name);
    this.put(name, things, (placed, model) => {
      const places = placed.copies.map(({ at }) => at);
      const standing = model.standAll(name, places);
      placed.parts = places.flatMap((at) => partsAt(model, at, standing));
      return standing;
    });
  }

  /** Whether a thing that is put down is to be seen: it may stand ready long before it is. */
  show(name: string, isSeen: boolean): void {
    const placed = this.things.get(name);
    if (!placed || placed.isSeen === isSeen) return;
    placed.isSeen = isSeen;
    placed.standing?.show(isSeen);
    this.changed();
  }

  /** Whether a thing is there to be seen, once it has loaded. */
  isShown(name: string): boolean {
    return this.things.get(name)?.isSeen ?? false;
  }

  remove(name: string): void {
    const placed = this.things.get(name);
    if (!placed) return;
    this.things.delete(name);
    placed.standing?.remove();
    this.changed();
  }

  /** Takes away everything whose name this refuses. */
  keepOnly(kept: (name: string) => boolean): void {
    for (const name of [...this.things.keys()]) if (!kept(name)) this.remove(name);
  }

  /** The highest point of a thing. */
  topOf(name: string): number | null {
    return this.things.get(name)?.top ?? null;
  }

  /** The points of a thing, or of one of many, furthest out on every side: what it covers, from wherever it is seen. None until its model has loaded. */
  outlineOf(name: string, copy = 0): readonly Vector3[] {
    const placed = this.things.get(name);
    if (!placed?.parts) return [];
    const outline = placed.outline ??= placed.copies.length > 0 ? furthestOut((placed.model?.parts ?? []).map(({ corners, local }) => ({ corners, at: local })), "small") : furthestOut(placed.parts);
    const one = placed.copies[copy];
    return one ? one.outline ??= outline.map((point) => spotIn(point, one.at)) : outline;
  }

  /** What a thing is made of as it stands: null until its model has loaded, and nothing if it couldn't be. */
  partsOf(name: string): readonly PartThere[] | null {
    return this.things.get(name)?.parts ?? null;
  }

  /** The room a thing takes, in the world; null until its model has loaded. */
  boundsOf(name: string): Box | null {
    const corners = this.cornersOf(name);
    return corners.length > 0 ? boxOf(corners) : null;
  }

  /** The corners of the boxes round a thing's parts, in the world: the room it takes, whichever way it is turned. None until its model has loaded. */
  cornersOf(name: string): readonly Vector3[] {
    return (this.partsOf(name) ?? []).flatMap(({ box }) => box);
  }

  /**
   * The room a thing takes where it stands, by all it is made of but for what one steps over or walks on, band by band of
   * height over the ground there; none until its model has loaded, and as that was made however its pieces move. `piece`: every
   * square of so many metres of it on its own, for what one may walk into. `floor`: how high the floor is that one walks on
   * instead of the ground, such as a loft's.
   */
  roomOf(name: string, piece = Infinity, floor?: number): Room {
    const placed = this.things.get(name);
    if (!placed?.parts) return [];
    const measured = floor === undefined ? `${piece}` : `${piece} over ${floor}`;
    const room = placed.rooms.get(measured) ?? roomOfFaces(placed.parts.map((part) => part.facesOver(floor === undefined ? this.underfoot : () => floor, placed.passed)), piece, placed.steppedOver);
    placed.rooms.set(measured, room);
    return room;
  }

  /** Whether that room is known already: working it out takes a while. */
  isMeasured(name: string, piece = Infinity): boolean {
    return this.things.get(name)?.rooms.has(`${piece}`) ?? true;
  }

  get loading(): boolean {
    return this.loads.size > 0;
  }

  /** The names of all that stands there. */
  get names(): readonly string[] {
    return [...this.things.keys()];
  }

  /** Loads a model and has it stand under a name, unless what stands there was asked for in the same words. */
  private put(name: string, asked: Thing | Things, stand: (placed: Placed, model: ThingModel) => Standing): void {
    const key = JSON.stringify(asked);
    if (this.things.get(name)?.key === key) return;
    this.remove(name);
    const copies = "at" in asked ? asked.at.map((thing) => ({ at: placeMatrix(thing), outline: null })) : [];
    const placed: Placed = { key, isSeen: true, model: null, standing: null, parts: null, copies, top: "height" in asked ? asked.height : 0, outline: null, passed: "passed" in asked ? asked.passed : undefined, steppedOver: ("steppedOver" in asked ? asked.steppedOver : undefined) ?? STEPPED_OVER, rooms: new Map() };
    this.things.set(name, placed);
    const load = this.load(name, placed, asked.model, stand).finally(() => this.loads.delete(load));
    this.loads.add(load);
  }

  private async load(name: string, placed: Placed, model: string, stand: (placed: Placed, model: ThingModel) => Standing): Promise<void> {
    try {
      const loaded = await this.engine.modelOf(model);
      if (this.things.get(name) !== placed) return;
      placed.model = loaded;
      placed.standing = stand(placed, loaded);
      if (!placed.isSeen) placed.standing.show(false);
      placed.top = this.boundsOf(name)?.max.y ?? placed.top;
      this.changed();
    } catch (error) {
      placed.parts = [];
      console.warn(`${model} couldn't be put in the camp`, error);
    }
  }
}

/** The parts of a model that stands there. */
const partsAt = ({ parts }: ThingModel, at: Matrix, standing: Standing): readonly PartThere[] => parts.map((part, index) => new PartThere(part, at, () => standing.loosen(index)));

/** The size of a model that hasn't been put anywhere yet. */
function sizeOf({ parts }: ThingModel): Vector3 {
  const { min, max } = boxOf(parts.flatMap(boxIn));
  return max.subtract(min);
}
