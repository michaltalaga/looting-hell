import type { BoardHighlights } from "../../application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../application/view/battle/boardPicture";
import type { PropLook } from "../../domain/model/scenery";
import type { FigureEngine } from "../engine/figureEngine";
import type { Standing } from "../engine/thingEngine";
import type { Matrix } from "../space/matrix";
import type { Spot } from "../space/vector3";
import type { Spattered } from "./blood/spatter";
import type { Sight } from "./boardSight";
import type { BattleComponents } from "./components/components";
import type { FarTest, FighterPose } from "./crowd/fighterCrowd";
import type { Puff } from "./crowd/shots/powder";
import type { FootLight } from "./footLight";
import type { SeenSpot } from "./pickOnBoard";
import type { GlowingPiece } from "./stage/scenery/glowingPieces";
import type { Look, StoreysInView } from "./storeysInView";

/** A prop that stands on a board in as many places as it was put in. */
export interface PropsPut extends Pick<Standing, "show" | "remove"> {
  /** Stands it in as many other places, where it was put there to move. */
  moveTo(places: readonly Matrix[]): void;
}

/** A prop ready to be put on a board. */
export interface PropModel {
  /** Puts it in every one of these places, all of them drawn in one go; `moves`: whether it is to be moved later. */
  putAll(places: readonly Matrix[], moves: boolean): PropsPut;
}

/** What draws the props of a board. */
export interface PropEngine {
  /** Gets a prop ready, from the model at this address; what stands in for it where it has none, or one that can't be read. */
  propOf(prop: PropLook, url: string | null): Promise<PropModel>;
}

/** What there is in a picture of a battle beside its board and its fighters. */
export interface BoardMoment {
  /** How many seconds after the last picture this one is. */
  readonly seconds: number;
  readonly storeys: StoreysInView;
  /** The light at fighters' feet. */
  readonly feet: readonly FootLight[];
  /** The light of lamps and fires on those in view. */
  readonly lit: readonly BattleComponents["lit"][];
  readonly blood: Spattered;
  /** All that hangs in the air: smoke, sparks and the streaks behind arrows. */
  readonly smoke: readonly Puff[];
  /** How everybody in view holds themselves, for whoever draws something on them. */
  readonly poses: () => readonly FighterPose[];
}

/** Where a spot over a board is in the picture. One behind the viewer has a place there too, though it isn't seen. */
export interface SpotOnPage extends SeenSpot {
  readonly isAhead: boolean;
}

/** What draws one battlefield, whichever 3D engine that is and in whatever look. What stands where, who does what and who looks from where is told it. */
export interface BoardEngine {
  /** The fighters, and what they hold. */
  readonly figures: FigureEngine;
  readonly props: PropEngine;
  /** Whether somebody here looks so small that a simple copy of them does; left out where everybody is always drawn in full. */
  readonly isFar?: FarTest;
  /** How many seconds ago the last picture was drawn. */
  readonly sinceLast: number;
  /** How a board is looked at that nobody has looked at yet. */
  opening(board: BoardPicture): Sight;
  /** Another board is about to be drawn: sets the light for it, before the models of all that is on it have loaded. */
  prepareFor(board: BoardPicture): void;
  /** Lays this board's ground in place of the one before, whose fires go out. */
  lay(board: BoardPicture, props: readonly PropLook[]): void;
  /** Lights all that glows on the board, once everything stands there. */
  kindle(board: BoardPicture, glowing: readonly GlowingPiece[]): void;
  /** Shows the cells of the ground, while they are to be seen, and marks what the battle marks there. */
  mark(space: BoardCells, highlights: BoardHighlights, storeys: StoreysInView): void;
  /** Looks at the board so from now on. */
  look(sight: Sight): void;
  /** Readies the next picture. */
  draw(moment: BoardMoment): void;
  /** Where a spot over the board is on a canvas of this size. */
  onPage(spot: Spot, width: number, height: number): SpotOnPage;
  /** The way the viewer looks through a spot of a canvas of this size. */
  lookThrough(x: number, y: number, width: number, height: number): Look;
  /** Draws the picture. */
  render(): void;
  /** Whether all that is to be in the last picture was, with nothing still being made for it. */
  isWhole(): boolean;
  dispose(): void;
}
