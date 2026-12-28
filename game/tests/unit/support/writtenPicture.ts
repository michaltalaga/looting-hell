import type { BodyAsked, FigureEngine, FootSpot, Surface } from "../../../src/presentation/engine/figureEngine";
import type { Steps } from "../../../src/presentation/figures/bitByBit";
import type { Body, BodyPart } from "../../../src/presentation/figures/body";
import { BodyRows } from "../../../src/presentation/figures/bodyRows";
import type { HeldModel, HeldPiece } from "../../../src/presentation/figures/heldModel";
import { heldModel } from "../../../src/presentation/figures/heldModel";
import { Matrix } from "../../../src/presentation/space/matrix";
import { Vector3 } from "../../../src/presentation/space/vector3";

/** Something a picture was told to show: a part of a model, where, and in which row of its moves. */
export interface Shown {
  readonly part: string;
  readonly at: Vector3;
  readonly row: number;
}

/** So many rows has each clip of the bodies made here, at one a second. */
export const ROWS = 3;
/** Where the hand of those bodies is, over the spot they stand on. */
export const HAND = new Vector3(0, 1, 0);

/** A 3D engine that draws nothing: it writes down what it is told to show, and any model asked of it is one part of its address. */
export class WrittenPicture implements FigureEngine {
  /** All there was in the last picture. */
  shown: Shown[] = [];
  readonly footSpot: FootSpot = { wide: 1, draw: (at) => this.show("foot spot", at, 0) };

  bodyOf({ model, clips }: BodyAsked): Promise<Steps<Body>> {
    return Promise.resolve(this.body(model, [...clips.keys()]));
  }

  heldOf(model: string): Promise<HeldModel> {
    return Promise.resolve(heldModel([this.piece(model, [Vector3.Zero(), new Vector3(0, 1, 0)])]));
  }

  made(name: string, _surface: Surface): HeldPiece {
    return this.piece(name, []);
  }

  begin(): void {
    this.shown = [];
  }

  finish(): void {}

  dispose(): void {}

  private *body(url: string, names: readonly string[]): Steps<Body> {
    yield;
    const count = names.length * ROWS;
    const clips = new Map(names.map((name, index) => [name, { start: index * ROWS, end: (index + 1) * ROWS - 1, rate: 1 }]));
    const sockets = new Map([["socket_hand_r", Float32Array.from(Array.from({ length: count }, () => Array.from(Matrix.Translation(HAND.x, HAND.y, HAND.z).m)).flat())]]);
    const part: BodyPart = { name: "body", world: Matrix.Identity(), far: null, skin: () => null, draw: (at, _colour, row = 0) => this.show(url, at, row) };
    const rows = new BodyRows({ recordings: [], sockets, joints: [], bones: [], parents: [], spareFrom: count, count });
    return { url, parts: [part], clips, sockets, joints: [], jointNames: [], height: 1.7, rows, notes: new Map() };
  }

  private piece(name: string, corners: readonly Vector3[]): HeldPiece {
    return { name, corners, local: Matrix.Identity(), faces: () => [], draw: (at, _colour, row = 0) => this.show(name, at, row) };
  }

  private show(part: string, at: Matrix, row: number): void {
    this.shown.push({ part, at: at.getTranslation(), row });
  }
}
