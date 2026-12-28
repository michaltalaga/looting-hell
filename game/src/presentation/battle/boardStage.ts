import type { TacticalHighlights } from "../../application/battle/tactics/tacticalHighlights";
import type { BattleFighter, BattleFighterId, BattleState } from "../../domain/battle/battleState";
import type { DoorId } from "../../domain/battle/board";
import type { GridSpace } from "../../domain/battle/ports/gridSpace";
import type { Point } from "../../domain/battle/point";
import type { TacticalSessionEvent } from "../../domain/battle/tacticalEvents";
import type { PropDefinition } from "../../domain/model/battlefield";
import type { Spot } from "../dom/coverings";
import type { Sight } from "./boardSight";
import type { FighterFigure } from "./fighterFigure";
import type { StoreysInView } from "./storeysInView";

/** What a click on the board landed on. */
export type Picked = { readonly fighterId: BattleFighterId } | { readonly doorId: DoorId } | { readonly ground: Point } | null;

/** What the stage draws each frame. */
export interface StageFrame {
  readonly state: BattleState;
  /** Those whose move it is: who acts now, or goes where the player points next. */
  readonly active: ReadonlySet<BattleFighterId>;
  /** Those of whom nothing more is asked now, such as whoever has acted this round already. */
  readonly atRest: ReadonlySet<BattleFighterId>;
  /** Where those who walk about freely are bound, marked on the ground. */
  readonly bound: readonly Point[];
  /** Where enemies were last seen who are out of sight now, marked on the ground; nowhere unless told so. */
  readonly lastSeen?: readonly Point[];
  /** Whether to see into every house, not only into those with somebody inside: their tops are off. */
  readonly looksInside?: boolean;
  /** Which storey of the houses is shown, and so what is in view; the ground unless said otherwise. */
  readonly storeys?: StoreysInView;
  readonly props: readonly PropDefinition[];
  /** The props of all that may lie about to be taken up, one for each thing, those too that nobody has found yet; none unless told so. */
  readonly things?: readonly string[];
  readonly sideIndex: (sideId: string) => number;
  readonly figureOf: (fighter: BattleFighter) => FighterFigure | null;
}

/** A part of a fighter to find on the screen: over their head, where a tag goes, or their middle. */
export type BodyPart = "head" | "chest";

/** Where a part of a fighter is on the screen, in pixels from the canvas's top left. */
export interface ScreenSpot {
  readonly fighterId: BattleFighterId;
  readonly x: number;
  readonly y: number;
}

/** Somebody or something that stands on the board. */
export type Placed = Pick<BattleFighter, "id" | "at">;

/** A battlefield drawn on a canvas, whatever it looks like: the board and its fighters, a camera, and finding what a click landed on. */
export interface BoardStage {
  /** Whether the board and every fighter are drawn, with nothing still loading. */
  readonly isReady: boolean;
  /** Has these figures, who may come onto the board later, made ready from now on, a little in each frame: whoever comes is then there at once, and the picture never stands still for it. */
  expect(figures: readonly FighterFigure[]): void;
  /** Whether any of those expected aren't ready yet. */
  readonly isExpecting: boolean;
  draw(frame: StageFrame): void;
  /** Something happened in the battle just now: the stage shows it its own way, such as blood from a wound, or not at all. */
  announce(event: TacticalSessionEvent): void;
  render(): void;
  /** The fighter a click at these canvas pixels landed on, or else the door, or the spot on the board, or nothing. */
  pick(x: number, y: number, width: number, height: number, fighters: readonly BattleFighter[]): Picked;
  /** The spot on the board under these canvas pixels, on the storey shown or on stairs, or null off the board. */
  groundPoint(x: number, y: number, width: number, height: number): Point | null;
  /** The ground under these canvas pixels, or what is as high as the storey shown, beyond the board's edges too, or null where the picture shows none. */
  groundAt(x: number, y: number, width: number, height: number): Point | null;
  /** Where these fighters' heads are on a canvas of this size, or another part of them; of a thing on the board, as high up. */
  screenSpots(fighters: readonly Placed[], width: number, height: number, part?: BodyPart): readonly ScreenSpot[];
  /** Where a fighter is seen on a canvas of this size: spots all over them as they are drawn now, none while they aren't. */
  spotsOver(fighterId: BattleFighterId, width: number, height: number): readonly Spot[];
  /** Moves the camera's aim across the board, in metres to its right and forward as the camera looks. */
  pan(right: number, forward: number): void;
  /** Turns the camera round its aim by this angle, in radians: more than 0 to look farther left. */
  turn(radians: number): void;
  /** Moves the camera nearer its aim (more than 0) or farther (less than 0): by e (about 2.7) times for each 1, within its limits. */
  zoom(steps: number): void;
  /** How the camera looks at the board now; null before a board is shown. */
  readonly sight: Sight | null;
  /** Has the camera look at the board so from now on, at once. */
  lookFrom(sight: Sight): void;
  dispose(): void;
}

/** A battlefield cut into cells, some of them lit. */
export interface GridStage extends BoardStage {
  /** Draws the grid's lines, while there are to be any, and lights the cells the battle lights up. */
  drawCells(space: GridSpace, highlights: TacticalHighlights): void;
}
