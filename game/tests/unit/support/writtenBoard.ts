import type { BoardHighlights } from "../../../src/application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../../src/application/view/battle/boardPicture";
import type { PropLook } from "../../../src/domain/model/scenery";
import type { BoardEngine, BoardMoment, PropEngine, PropModel, SpotOnPage } from "../../../src/presentation/battle/boardEngine";
import type { Sight } from "../../../src/presentation/battle/boardSight";
import type { GlowingPiece } from "../../../src/presentation/battle/stage/scenery/glowingPieces";
import type { Look } from "../../../src/presentation/battle/storeysInView";
import type { Matrix } from "../../../src/presentation/space/matrix";
import type { Spot } from "../../../src/presentation/space/vector3";
import { WrittenPicture } from "./writtenPicture";

/** How high over the ground the viewer's eye is, in metres. */
const EYE = 100;

/** A prop that was put on the board: from which model, in which places, and whether it is to be seen. */
export interface PropStood {
  readonly id: string;
  readonly url: string | null;
  places: readonly Matrix[];
  isSeen: boolean;
}

/** A 3D engine that draws no battlefield: it writes down what it is told to show of one, seen straight from above, and in which order it was told. */
export class WrittenBoard implements BoardEngine {
  readonly figures = new WrittenPicture();
  readonly standing = new Set<PropStood>();
  readonly told: string[] = [];
  readonly sinceLast: number;
  glowing: readonly GlowingPiece[] = [];
  marked: BoardHighlights | null = null;
  moment: BoardMoment | null = null;
  sight: Sight | null = null;
  /** Whether all of the picture is there, as far as the engine is concerned. */
  whole = true;
  readonly props: PropEngine = { propOf: (prop, url) => this.modelsArrive.then(() => this.modelOf(prop, url)) };
  private readonly modelsArrive: Promise<void>;

  /** Its props' models are there once `modelsArrive`; each picture comes so many seconds after the last. */
  constructor(modelsArrive: Promise<void> = Promise.resolve(), sinceLast = 1 / 60) {
    this.modelsArrive = modelsArrive;
    this.sinceLast = sinceLast;
  }

  opening({ width, depth }: BoardPicture): Sight {
    return { aim: { x: width / 2, z: depth / 2 }, yaw: 0, pitch: 1, metresHigh: 20 };
  }

  prepareFor({ terrainId }: BoardPicture): void {
    this.told.push(`light ${terrainId}`);
  }

  lay({ terrainId }: BoardPicture): void {
    this.told.push(`lay ${terrainId}`);
  }

  kindle(_board: BoardPicture, glowing: readonly GlowingPiece[]): void {
    this.told.push("kindle");
    this.glowing = glowing;
  }

  mark(_space: BoardCells, highlights: BoardHighlights): void {
    this.marked = highlights;
  }

  look(sight: Sight): void {
    this.sight = sight;
  }

  draw(moment: BoardMoment): void {
    this.moment = moment;
  }

  onPage({ x, y, z }: Spot, width: number, height: number): SpotOnPage {
    const { aim, metresHigh } = this.sight!;
    const perMetre = height / metresHigh;
    return { x: width / 2 + (x - aim.x) * perMetre, y: height / 2 - (z - aim.z) * perMetre, perMetre, isAhead: y < EYE };
  }

  lookThrough(x: number, y: number, width: number, height: number): Look {
    const { aim, metresHigh } = this.sight!;
    const perMetre = height / metresHigh;
    return { from: { x: aim.x + (x - width / 2) / perMetre, y: EYE, z: aim.z - (y - height / 2) / perMetre }, step: { x: 0, y: -1, z: 0 } };
  }

  render(): void {
    this.told.push("render");
  }

  isWhole(): boolean {
    return this.whole;
  }

  dispose(): void {
    this.told.push("gone");
  }

  private modelOf({ id }: PropLook, url: string | null): PropModel {
    return {
      putAll: (places) => {
        const stood: PropStood = { id, url, places, isSeen: true };
        this.standing.add(stood);
        return {
          moveTo: (others) => {
            stood.places = others;
          },
          show: (isSeen) => {
            stood.isSeen = isSeen;
          },
          remove: () => this.standing.delete(stood),
        };
      },
    };
  }
}
