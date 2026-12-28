import type { Mesh } from "@babylonjs/core";
import { Matrix } from "../../space/matrix";
import type { FighterFigure, HeldPart } from "../fighterFigure";
import type { BakedBody } from "./bakedBody";
import type { HeldModel } from "./heldModel";
import { fitMatrix, heldModelOf } from "./heldModel";
import type { ModelLibrary } from "./modelLibrary";
import { Readied } from "./readied";
import { isLoaded } from "./weaponReach";

const FLOATS_PER_MATRIX = 16;

/** Where the bone that holds something is, of somebody placed so who shows this row of their body's moves. */
export const socketAt = (socket: Float32Array, row: number, placement: Matrix): Matrix => Matrix.FromArray(socket, row * FLOATS_PER_MATRIX).multiply(placement);

/** Something somebody holds, where it is on the board: its own axes, as it is made, taken there. */
export interface InHand {
  readonly part: HeldPart;
  readonly model: HeldModel;
  readonly placed: Matrix;
}

/** The models of what figures hold, each loaded the first time it is asked for, and how they sit in the hand. */
export class HeldModels {
  private readonly library: ModelLibrary;
  private readonly dress: (mesh: Mesh) => void;
  private readonly models = new Readied<HeldModel>();
  private readonly fits = new WeakMap<HeldPart, Matrix>();

  /** `dress` gives each mesh its material. */
  constructor(library: ModelLibrary, dress: (mesh: Mesh) => void) {
    this.library = library;
    this.dress = dress;
  }

  /** A model by its address: "waiting" while it loads, null when it couldn't be read. */
  ask(url: string): HeldModel | "waiting" | null {
    return this.models.ask(url, async () => heldModelOf(await this.library.get(url), this.dress));
  }

  /** A model that is at hand; null for any other, which begins to load. */
  get(url: string): HeldModel | null {
    const found = this.ask(url);
    return found === "waiting" ? null : found;
  }

  lacks(url: string): boolean {
    return this.models.lacks(url);
  }

  get coming(): readonly string[] {
    return this.models.coming;
  }

  settled(): Promise<void> {
    return this.models.settled();
  }

  /** A part's size and fit in the axes of the bone that holds it, worked out once for each part. */
  fit(part: HeldPart, model: HeldModel): Matrix {
    const found = this.fits.get(part) ?? fitMatrix(part, model.length);
    this.fits.set(part, found);
    return found;
  }

  /** Where a part is that somebody holds who is placed so and shows this row of their body's moves. */
  inHand(part: HeldPart, model: HeldModel, socket: Float32Array, row: number, placement: Matrix): Matrix {
    return this.fit(part, model).multiply(socketAt(socket, row, placement));
  }

  /** All that a figure holds in this row of its body's moves, leaving out what is put away or hasn't loaded, and what is laid against it. */
  allInHand(figure: FighterFigure, body: BakedBody, row: number, placement: Matrix): readonly InHand[] {
    return figure.held.flatMap((part): InHand[] => {
      const model = this.get(part.model);
      const socket = body.sockets.get(part.bone);
      if (!model || !socket || part.fitted || (part.loaded && !isLoaded(body, part.bone, row))) return [];
      return [{ part, model, placed: this.inHand(part, model, socket, row, placement) }];
    });
  }
}
