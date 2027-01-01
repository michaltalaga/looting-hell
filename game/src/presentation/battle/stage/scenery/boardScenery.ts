import type { BarrierShown } from "../../../../application/view/battle/battlePicture";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../../domain/model/scenery";
import type { Matrix } from "../../../space/matrix";
import type { PropEngine, PropsPut } from "../../boardEngine";
import type { ModelUrl } from "../../modelCatalogue";
import type { Picked } from "../../boardStage";
import { BrokenGate } from "./brokenGate";
import { HouseParts } from "./houseParts";
import type { OnPage, PageSpot } from "./housePicks";
import { LyingThings } from "./lyingThings";
import type { BoardSeen, MovingParts } from "./movingParts";
import { pieceMatrix } from "./piecePlace";

/** What scenery is of: a board, the props its pieces are, those that things lying about on it are, one for each thing, and what is to be broken down there. */
export interface SceneryOf {
  readonly board: BoardPicture;
  readonly props: readonly PropLook[];
  readonly things?: readonly string[] | undefined;
  readonly barrier?: BarrierShown | null;
}

/** A prop that stands on the board: in which places it always does, and whether some of it moves, which is then in none of those. */
interface Put {
  readonly propId: string;
  readonly put: PropsPut;
  readonly standing: readonly Matrix[];
  readonly moves: boolean;
  /** Whether it is under the ground, or may be. */
  readonly isInCellars: boolean;
}

/** The board's scenery: each prop in all of its places at once. The parts of houses move, what lies about is carried off, and what stands in the way is broken down. */
export class BoardScenery {
  private readonly engine: PropEngine;
  private readonly modelUrl: ModelUrl;
  private houses = new HouseParts([], []);
  private gate = new BrokenGate([], [], null);
  /** All that moves: the houses and the gate among it. */
  private moving: readonly MovingParts[] = [];
  private put: readonly Put[] = [];
  private isUnderground = false;
  /** Counts calls to show, so a slower one that was overtaken puts nothing up. */
  private generation = 0;

  constructor(engine: PropEngine, modelUrl: ModelUrl) {
    this.engine = engine;
    this.modelUrl = modelUrl;
  }

  /**
   * Puts up this board's scenery in place of the one before, once its models have loaded; `before` runs just ahead
   * of that, for whatever changes with it. Says whether it was put up.
   */
  async show({ board, props, things = [], barrier = null }: SceneryOf, before: () => void): Promise<boolean> {
    const generation = ++this.generation;
    const houses = new HouseParts(board.houses, props);
    const gate = new BrokenGate(board.pieces, props, barrier);
    const moving = [houses, gate, new LyingThings(things, props)];
    const moves = ({ id }: PropLook) => moving.some(({ propIds }) => propIds.includes(id));
    const used = props.filter((prop) => moves(prop) || board.pieces.some(({ propId }) => propId === prop.id));
    const models = await Promise.all(used.map(async (prop) => ({ prop, model: await this.engine.propOf(prop, this.modelUrl("props", prop.id)) })));
    if (generation !== this.generation) return false;
    this.clear();
    before();
    this.houses = houses;
    this.gate = gate;
    this.moving = moving;
    this.isUnderground = false;
    this.put = models.map(({ prop, model }) => {
      const standing = gate.propIds.includes(prop.id) ? [] : board.pieces.filter(({ propId }) => propId === prop.id).map(pieceMatrix);
      return {
        propId: prop.id,
        put: model.putAll([...standing, ...this.movedNow(prop.id)], moves(prop)),
        standing,
        moves: moves(prop),
        isInCellars: moving.some(({ cellarIds }) => cellarIds.includes(prop.id)),
      };
    });
    return true;
  }

  /** Moves what moves on by so many seconds: tops come off, doors swing and what is carried off is gone. Of a board seen from its cellars nothing else is left. */
  follow(seen: BoardSeen, seconds: number): void {
    const { isUnderground } = seen.storeys;
    if (isUnderground !== this.isUnderground) { for (const { put, isInCellars } of this.put) if (!isInCellars) put.show(!isUnderground); }
    this.isUnderground = isUnderground;
    const moved = this.moving.filter((parts) => parts.follow(seen, seconds));
    if (moved.length === 0) return;
    for (const { propId, put, standing, moves } of this.put) if (moves) put.moveTo([...standing, ...this.movedNow(propId)]);
  }

  /** What of it that can be pointed at is seen at this spot of the picture: a part of a house, or what is to be broken down. */
  pick(spot: PageSpot, onPage: OnPage): Picked {
    if (this.isUnderground) return null;
    return this.gate.isAt(spot, onPage) ? { barrier: true } : this.houses.pick(spot, onPage);
  }

  dispose(): void {
    this.generation += 1;
    this.clear();
  }

  /** Where the parts that move and are this prop stand now. */
  private movedNow(propId: string): readonly Matrix[] {
    return this.moving.flatMap((parts) => parts.placesOf(propId));
  }

  private clear(): void {
    for (const { put } of this.put) put.remove();
    this.put = [];
  }
}
