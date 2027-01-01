import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { BattleMoment } from "../../../application/view/battle/battleToShow";
import type { BoardHighlights } from "../../../application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../../application/view/battle/boardPicture";
import type { Point } from "../../../domain/battle/point";
import { floorHeight } from "../../../domain/battle/storeys";
import type { Spot } from "../../space/spot";
import type { Spot as InScene } from "../../space/vector3";
import type { BoardEngine } from "../boardEngine";
import type { Sight, SightKeeper } from "../boardSight";
import { isSamePlace } from "../boardSight";
import type { BodyPart, GridStage, Picked, Placed, ScreenSpot, StageFrame } from "../boardStage";
import { FighterCrowd } from "../crowd/fighterCrowd";
import type { FighterFigure } from "../fighterFigure";
import type { ModelUrl } from "../modelCatalogue";
import type { SeenSpot } from "../pickOnBoard";
import { onBoard, pickOnBoard } from "../pickOnBoard";
import type { Look, StoreysInView } from "../storeysInView";
import { spotAsHigh } from "../storeysInView";
import { BoardViewer } from "./boardViewer";
import { BoardScenery } from "./scenery/boardScenery";
import { glowingPieces } from "./scenery/glowingPieces";
import { over, partAt, StagePlay } from "./stagePlay";

/** What is looked at before anything is. */
const BOARD_CORNER: Point = { x: 0, z: 0 };

/**
 * A battlefield on whatever draws it: the board with all that stands on it, the fighters, who looks at them from where,
 * and what a click landed on. The engine is only told what there is to draw, and in whatever look it draws it.
 */
export class BattleStage implements GridStage {
  readonly crowd: FighterCrowd;
  private readonly engine: BoardEngine;
  private readonly sights: SightKeeper | null;
  private readonly scenery: BoardScenery;
  private readonly viewer = new BoardViewer();
  private readonly play: StagePlay;
  private board: BoardPicture | null = null;
  private boardShown: Promise<void> = Promise.resolve();
  private boardIsComing = false;

  /** `sights` shows a board as these last saw it, and keeps for them how it was left; without them, every board opens as the engine has it. */
  constructor(engine: BoardEngine, modelUrl: ModelUrl, sights: SightKeeper | null = null) {
    this.engine = engine;
    this.sights = sights;
    this.scenery = new BoardScenery(engine.props, modelUrl);
    this.crowd = new FighterCrowd(engine.figures, engine.isFar);
    this.play = new StagePlay({ engine, crowd: this.crowd, moving: this.scenery });
  }

  /** Resolves once the board last asked for stands there. */
  get ready(): Promise<void> {
    return this.boardShown;
  }

  get isReady(): boolean {
    return this.play.isDrawn;
  }

  expect(figures: readonly FighterFigure[]): void {
    this.play.expect(figures);
  }

  get isExpecting(): boolean {
    return this.play.isExpecting;
  }

  draw(frame: StageFrame): void {
    const { play } = this;
    const seconds = play.stepOf(frame);
    if (frame.field.board !== this.board) this.showBoard(frame.field.board, frame);
    // The canvas may have another size than before.
    this.lookAgain();
    play.follow(frame, seconds, { boardIsComing: this.boardIsComing, aim: this.sight?.aim ?? BOARD_CORNER });
    const { storeys, feet, lit, blood, smoke } = play;
    this.engine.draw({ seconds, storeys, feet, lit, blood, smoke, poses: () => play.poses });
    play.makeReady(this.isReady);
  }

  drawCells(space: BoardCells, highlights: BoardHighlights): void {
    this.engine.mark(space, highlights, this.storeys);
  }

  announce(event: BattleMoment): void {
    this.play.announce(event);
  }

  render(): void {
    this.engine.render();
    this.play.drawn();
  }

  pick(x: number, y: number, width: number, height: number, fighters: readonly FighterShown[]): Picked {
    const onPage = (spot: InScene) => this.seenOnPage(spot, width, height);
    return pickOnBoard({ x, y }, this.storeys.amongFighters(fighters), {
      seenAt: (at, high) => onPage(over(at, high)),
      scenery: () => this.scenery.pick({ x, y }, onPage),
      things: this.play.things,
      ground: () => this.storeys.met(this.lookThrough(x, y, width, height)),
      board: this.board,
    });
  }

  groundPoint(x: number, y: number, width: number, height: number): Point | null {
    return onBoard(this.storeys.met(this.lookThrough(x, y, width, height)), this.board);
  }

  groundAt(x: number, y: number, width: number, height: number): Point | null {
    return spotAsHigh(this.lookThrough(x, y, width, height), floorHeight(this.storeys.level));
  }

  screenSpots(fighters: readonly Placed[], width: number, height: number, part: BodyPart = "head"): ScreenSpot[] {
    return fighters.map(({ id, at }) => {
      const { x, y } = this.engine.onPage(partAt(at, part), width, height);
      return { fighterId: id, x, y };
    });
  }

  spotsOver(fighterId: string, width: number, height: number): readonly Spot[] {
    return this.play.spotsOver(fighterId, (spot) => this.seenOnPage(spot, width, height));
  }

  pan(right: number, forward: number): void {
    this.viewer.pan(right, forward);
    this.lookAgain();
  }

  turn(radians: number): void {
    this.viewer.turn(radians);
    this.lookAgain();
  }

  zoom(steps: number): void {
    this.viewer.zoom(steps);
    this.lookAgain();
  }

  get sight(): Sight | null {
    return this.viewer.sight;
  }

  lookFrom(sight: Sight): void {
    this.viewer.lookFrom(sight);
    this.lookAgain();
  }

  dispose(): void {
    if (this.board && this.sight) this.sights?.keep(this.board, this.sight);
    this.scenery.dispose();
    this.crowd.dispose();
    this.engine.dispose();
  }

  /** What of the board was in view in the last frame. */
  private get storeys(): StoreysInView {
    return this.play.storeys;
  }

  private lookAgain(): void {
    if (this.sight) this.engine.look(this.sight);
  }

  private showBoard(board: BoardPicture, { field, props, things }: StageFrame): void {
    // A board in the same place is looked at as the one before was.
    if (!isSamePlace(this.board, board)) this.viewer.show(board, this.sights?.of(board) ?? this.engine.opening(board));
    this.board = board;
    this.engine.prepareFor(board);
    this.boardIsComing = true;
    this.boardShown = this.scenery.show({ board, props, things, barrier: field.barrier?.propId ?? null }, () => this.engine.lay(board, props)).then((stands) => {
      if (!stands) return;
      const glowing = glowingPieces(board, props);
      this.engine.kindle(board, glowing);
      this.play.kindle(board, glowing);
      this.boardIsComing = false;
    });
  }

  private lookThrough(x: number, y: number, width: number, height: number): Look {
    return this.engine.lookThrough(x, y, width, height);
  }

  /** Where a spot over the board is on a canvas of this size; null behind the viewer. */
  private seenOnPage(spot: InScene, width: number, height: number): SeenSpot | null {
    const seen = this.engine.onPage(spot, width, height);
    return seen.isAhead ? seen : null;
  }
}
