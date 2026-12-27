import { Mesh } from "@babylonjs/core";
import type { AbstractMesh, AssetContainer, Matrix, Scene, TransformNode } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { PrizeKind } from "../../../domain/battle/prize";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { ModelUrl } from "../modelCatalogue";
import { housesOn } from "../standingHouses";
import type { HousePick, OnPage, PageSpot } from "./housePicks";
import { HouseParts } from "./houseParts";
import { LyingPrize } from "./lyingPrize";
import { drawAtAll, modelAtAll } from "./manyPlaces";
import type { ModelLibrary } from "./modelLibrary";
import type { BoardSeen, MovingParts } from "./movingParts";
import { pieceMatrix } from "./piecePlace";
import { placeholderShape } from "./placeholders";
import { fraction } from "../fraction";
import type { SceneryLook } from "./surfaceLook";

/** Stands a prop in as many other places. */
type Move = (places: readonly Matrix[]) => void;

/** What scenery is of: a board, the props its pieces are, and what one side has come for on it, if anything. */
export interface SceneryOf {
  readonly board: Board;
  readonly props: readonly PropDefinition[];
  readonly prize?: PrizeKind | undefined;
}

/** The board's scenery: each prop's model, or its stand-in, drawn in one go for all its pieces, in the look given. The parts of houses move, and what a side has come for is carried off. */
export class SceneryView {
  private readonly scene: Scene;
  private readonly look: SceneryLook;
  private readonly library: ModelLibrary;
  private readonly modelUrl: ModelUrl;
  private readonly meshes: AbstractMesh[] = [];
  private readonly roots: TransformNode[] = [];
  private houses = new HouseParts([], []);
  /** All that moves: the houses among it. */
  private moving: readonly MovingParts[] = [];
  /** How each prop that moves is moved. */
  private readonly moves = new Map<string, Move>();
  /** What stands on the ground, which is out of view from a cellar. */
  private overGround: readonly AbstractMesh[] = [];
  private isUnderground = false;
  /** Counts calls to show, so a slower one that was overtaken draws nothing. */
  private generation = 0;

  constructor(scene: Scene, look: SceneryLook, library: ModelLibrary, modelUrl: ModelUrl) {
    this.scene = scene;
    this.look = look;
    this.library = library;
    this.modelUrl = modelUrl;
  }

  /** The scenery's meshes: what is seen, and throws shadows. */
  get drawn(): readonly AbstractMesh[] {
    return this.meshes;
  }

  /**
   * Draws this board's scenery in place of the one before, once its models have loaded; `before` runs just ahead
   * of that, for whatever changes with it. Says whether it was drawn.
   */
  async show({ board, props, prize }: SceneryOf, before: () => void): Promise<boolean> {
    const generation = ++this.generation;
    const houses = new HouseParts(housesOn(board, props), props);
    const moving = [houses, ...(prize ? [new LyingPrize(prize.propId)] : [])];
    const moves = (prop: PropDefinition) => moving.some(({ propIds }) => propIds.includes(prop.id));
    const used = props.filter((prop) => moves(prop) || board.pieces.some((piece) => piece.propId === prop.id));
    const models = await Promise.all(used.map(async (prop) => {
      const url = this.modelUrl("props", prop.id);
      // A model that can't be read is drawn as its stand-in.
      return url ? await this.library.get(url).catch(() => null) : null;
    }));
    if (generation !== this.generation) return false;
    this.clear();
    before();
    this.houses = houses;
    this.moving = moving;
    this.isUnderground = false;
    const overGround: AbstractMesh[] = [];
    for (const [index, prop] of used.entries()) {
      const before = this.meshes.length;
      const standing = board.pieces.filter((piece) => piece.propId === prop.id).map((piece) => pieceMatrix(piece));
      const places = [...standing, ...this.movedNow(prop.id)];
      const model = models[index];
      const move = model ? this.drawModel(model, prop, places, moves(prop)) : this.drawPlaceholder(prop, places, moves(prop));
      if (moves(prop)) this.moves.set(prop.id, (moved) => move([...standing, ...moved]));
      if (!moving.some(({ cellarIds }) => cellarIds.includes(prop.id))) overGround.push(...this.meshes.slice(before));
    }
    this.overGround = overGround;
    return true;
  }

  /** Moves what moves on by so many seconds: tops come off, doors swing and what is carried off is gone. Of a board seen from its cellars nothing else is left. */
  follow(seen: BoardSeen, seconds: number): void {
    const { isUnderground } = seen.storeys;
    if (isUnderground !== this.isUnderground) { for (const mesh of this.overGround) mesh.setEnabled(!isUnderground); }
    this.isUnderground = isUnderground;
    const moved = this.moving.filter((parts) => parts.follow(seen, seconds));
    if (moved.length === 0) return;
    for (const [propId, move] of this.moves) move(this.movedNow(propId));
  }

  /** What of a house is seen at this spot of the picture. */
  houseAt(spot: PageSpot, onPage: OnPage): HousePick | null {
    return this.isUnderground ? null : this.houses.pick(spot, onPage);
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
    for (const mesh of [...this.meshes.splice(0), ...this.roots.splice(0)]) mesh.dispose();
    this.moves.clear();
  }

  /** A prop with a model: each of its meshes drawn once for all its places. */
  private drawModel(model: AssetContainer, prop: PropDefinition, places: readonly Matrix[], moves: boolean): Move {
    const { root, meshes, moveTo } = modelAtAll(model, prop.id, places, (mesh) => this.look.dress(mesh, prop.kind), moves);
    this.meshes.push(...meshes.map(asScenery));
    if (root) this.roots.push(root);
    return moveTo;
  }

  /** A prop without a model yet: its stand-in, one mesh per material, drawn once for all its places. */
  private drawPlaceholder(prop: PropDefinition, places: readonly Matrix[], moves: boolean): Move {
    const all: Move[] = [];
    const shape = placeholderShape(prop, Math.floor(fraction(prop.id.length * 131 + prop.id.charCodeAt(0)) * 1000));
    for (const [surface, data] of shape) {
      const mesh = new Mesh(`${prop.id} ${surface}`, this.scene);
      data.applyToMesh(mesh);
      mesh.material = this.look.material(surface, prop.glow);
      all.push(drawAtAll(mesh, places, moves));
      this.meshes.push(asScenery(mesh));
    }
    return (other) => all.forEach((move) => move(other));
  }
}

function asScenery(mesh: Mesh): Mesh {
  mesh.receiveShadows = true;
  mesh.metadata = "scenery";
  return mesh;
}
