import type { BaseTexture, ThinEngine } from "@babylonjs/core";
import { Matrix } from "../../space/matrix";

const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_PLACE = 3;
const FLOATS_PER_TEXEL = 4;

/** The matrices of a body's bones, row by row, as the meshes that sit alike in the model take them, and the texture the graphics card reads them from. */
export interface Recording {
  readonly data: Float32Array;
  readonly texture: BaseTexture | null;
  /** From the world back into the meshes' own space. */
  readonly meshInverse: Matrix;
}

/** What a baked body's rows are made of. */
interface Recorded {
  readonly recordings: readonly Recording[];
  readonly sockets: ReadonlyMap<string, Float32Array>;
  readonly joints: readonly Float32Array[];
  /** The bones' names, and the number of the bone each hangs from; less than 0 for the first. */
  readonly bones: readonly string[];
  readonly parents: readonly number[];
  readonly spareFrom: number;
  readonly count: number;
}

/** One number after another, everything that is recorded of a body held in one way: its bones, its sockets and its joints. All clips of one model give it in the same order, so two may be mixed. */
export type HeldBody = Float32Array;

/** A limb, by the names of the bone it begins with and of the one it hangs from. */
interface Limb {
  readonly from: string;
  readonly on: string;
}

/**
 * The rows of a baked body, each read as a whole. The spare ones after its clips can be written while the game runs, so a
 * body can be drawn as no clip has it: between two rows, between two clips, or with one arm doing something else.
 */
export class BodyRows {
  /** How many numbers a held body takes. */
  readonly size: number;
  private readonly recorded: Recorded;
  private readonly floatsPerRow: number;
  private readonly limbs = new Map<string, LimbPlaces>();

  constructor(recorded: Recorded) {
    this.recorded = recorded;
    this.floatsPerRow = (recorded.bones.length + 1) * FLOATS_PER_MATRIX;
    this.size = recorded.recordings.length * this.floatsPerRow + recorded.sockets.size * FLOATS_PER_MATRIX + recorded.joints.length * FLOATS_PER_PLACE;
  }

  /** How many rows are spare. */
  get spare(): number {
    return this.recorded.count - this.recorded.spareFrom;
  }

  /** The body as a clip has it at this row, or part of the way to the next one. */
  read(row: number, into: HeldBody = new Float32Array(this.size)): HeldBody {
    const whole = Math.floor(row);
    this.eachPart((data, floats, at) => into.set(data.subarray(whole * floats, (whole + 1) * floats), at));
    const share = row - whole;
    if (share > 0) this.eachPart((data, floats, at) => blend(into, at, data, (whole + 1) * floats, floats, share));
    return into;
  }

  /** Writes a held body into a spare row, counted from 0, and gives the number of the row to show. */
  write(spare: number, held: HeldBody): number {
    const row = this.recorded.spareFrom + spare;
    this.eachPart((data, floats, at) => data.set(held.subarray(at, at + floats), row * floats));
    for (const { data, texture } of this.recorded.recordings) {
      const [internal, scene] = [texture?.getInternalTexture(), texture?.getScene()];
      if (internal && scene) (scene.getEngine() as ThinEngine).updateTextureData(internal, data.subarray(row * this.floatsPerRow, (row + 1) * this.floatsPerRow), 0, row, this.floatsPerRow / FLOATS_PER_TEXEL, 1);
    }
    return row;
  }

  /** Has a limb, with what it holds, do as another held body's does, hanging where this body has it. */
  lendLimb(limb: Limb, from: HeldBody, to: HeldBody): void {
    const { bones, sockets, on } = this.placesOf(limb);
    this.recorded.recordings.forEach(({ meshInverse }, recording) => {
      const start = recording * this.floatsPerRow;
      const held = (body: HeldBody) => Matrix.FromArray(body, start + on * FLOATS_PER_MATRIX);
      const moved = Matrix.Invert(held(from)).multiply(held(to));
      for (const bone of bones) move(from, to, start + bone * FLOATS_PER_MATRIX, moved);
      if (recording > 0) return;
      const inWorld = meshInverse.multiply(moved).multiply(Matrix.Invert(meshInverse));
      for (const socket of sockets) move(from, to, this.socketsFrom + socket * FLOATS_PER_MATRIX, inWorld);
    });
  }

  /** Where a held body has each bone that moves the meshes drawn with this texture, one matrix after another, by the bone's number. */
  bonesOf(held: HeldBody, texture: BaseTexture | null): Float32Array {
    const recording = Math.max(0, this.recorded.recordings.findIndex((each) => each.texture === texture));
    return held.subarray(recording * this.floatsPerRow, (recording + 1) * this.floatsPerRow);
  }

  /** Where a held body has a socket, by its name; null for one it lacks. */
  socketOf(held: HeldBody, name: string): Matrix | null {
    const socket = [...this.recorded.sockets.keys()].indexOf(name);
    return socket < 0 ? null : Matrix.FromArray(held, this.socketsFrom + socket * FLOATS_PER_MATRIX);
  }

  private get socketsFrom(): number {
    return this.recorded.recordings.length * this.floatsPerRow;
  }

  /** Which bones and sockets a limb is made of, and which bone it hangs from. */
  private placesOf({ from, on }: Limb): LimbPlaces {
    const { bones, parents, sockets } = this.recorded;
    const key = `${from} ${on}`;
    const found = this.limbs.get(key);
    if (found) return found;
    const first = bones.indexOf(from);
    const hangs = (bone: number): boolean => bone === first || (bone >= 0 && hangs(parents[bone] ?? -1));
    const inLimb = first < 0 ? [] : bones.flatMap((_, bone) => (hangs(bone) ? [bone] : []));
    const places = { bones: inLimb, sockets: [...sockets.keys()].flatMap((name, socket) => (inLimb.includes(bones.indexOf(name)) ? [socket] : [])), on: Math.max(0, bones.indexOf(on)) };
    this.limbs.set(key, places);
    return places;
  }

  /** Goes through everything recorded: its numbers, how many of them a row has, and where they begin in a held body. */
  private eachPart(take: (data: Float32Array, floats: number, at: number) => void): void {
    let at = 0;
    const next = (data: Float32Array, floats: number) => {
      take(data, floats, at);
      at += floats;
    };
    for (const { data } of this.recorded.recordings) next(data, this.floatsPerRow);
    for (const data of this.recorded.sockets.values()) next(data, FLOATS_PER_MATRIX);
    for (const data of this.recorded.joints) next(data, FLOATS_PER_PLACE);
  }
}

interface LimbPlaces {
  readonly bones: readonly number[];
  readonly sockets: readonly number[];
  readonly on: number;
}

/** Brings one held body this share of the way to another. Every point of it goes straight there, so no joint comes apart. */
export function mixInto(held: HeldBody, other: HeldBody, share: number): void {
  blend(held, 0, other, 0, held.length, share);
}

function blend(into: Float32Array, at: number, from: Float32Array, start: number, count: number, share: number): void {
  for (let index = 0; index < count; index += 1) {
    const now = into[at + index] as number;
    into[at + index] = now + ((from[start + index] as number) - now) * share;
  }
}

function move(from: HeldBody, to: HeldBody, at: number, by: Matrix): void {
  Matrix.FromArray(from, at).multiply(by).copyToArray(to, at);
}
