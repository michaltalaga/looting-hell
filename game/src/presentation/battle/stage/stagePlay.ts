import type { BattleMoment } from "../../../application/view/battle/battleToShow";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import { Vector3 } from "../../space/vector3";
import type { Spattered } from "../blood/spatter";
import { Spatter } from "../blood/spatter";
import { spillOf } from "../blood/spill";
import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { BoardEngine } from "../boardEngine";
import type { BodyPart, StageFrame } from "../boardStage";
import { BoardSystems } from "../components/boardSystems";
import type { BattleComponents } from "../components/components";
import type { FighterCrowd, FighterPose } from "../crowd/fighterCrowd";
import type { Puff } from "../crowd/shots/powder";
import { Powder } from "../crowd/shots/powder";
import type { FighterFigure } from "../fighterFigure";
import type { FootLight } from "../footLight";
import { FootLights } from "../footLight";
import type { SeenSpot } from "../pickOnBoard";
import { PART_HEIGHTS } from "../pickOnBoard";
import type { StoreysInView } from "../storeysInView";
import { GROUND_IN_VIEW } from "../storeysInView";
import type { SeenThing } from "../thingUnder";
import type { GlowingPiece } from "./scenery/glowingPieces";
import { lyingPlace } from "./scenery/lyingPlace";
import type { MovingParts } from "./scenery/movingParts";
import { boardSeen } from "./scenery/movingParts";

/** A frame never moves things on by more than this, in seconds, however long it took. */
const LONGEST_STEP = 0.1;

/** Nobody is in view anywhere. */
const NOWHERE = () => false;

/** The spot this many metres over a place on the board. */
export function over(at: Point, metres: number): Vector3 {
  return new Vector3(at.x, heightOf(at) + metres, at.z);
}

/** Where a part is of a fighter standing here. */
export const partAt = (at: Point, part: BodyPart): Vector3 => over(at, PART_HEIGHTS[part]);

/** What a battle goes on with on a stage. */
export interface StageParts {
  readonly engine: Pick<BoardEngine, "sinceLast" | "isWhole">;
  readonly crowd: FighterCrowd;
  /** What moves on the board beside the fighters. */
  readonly moving: { follow(...on: Parameters<MovingParts["follow"]>): void };
}

/**
 * A battle as it goes on on a stage, the same in every look: its fighters and the light at their feet, its houses,
 * the blood its blows spill and the smoke of its shots, and whether all of it is in the picture yet.
 */
export class StagePlay {
  private readonly spatter = new Spatter();
  private readonly parts: StageParts;
  private readonly footLights = new FootLights();
  private readonly powder = new Powder();
  private readonly systems = new BoardSystems();
  private underfoot: readonly FootLight[] = [];
  private lastFrame: StageFrame | null = null;
  private expected: readonly FighterFigure[] = [];
  private boardIsComing = true;
  /** Whether there has been a board to stand on yet. */
  private hasBoard = false;
  private loaded = false;
  private whole = false;

  constructor(parts: StageParts) {
    this.parts = parts;
  }

  /** How many seconds this frame moves things on by. */
  stepOf({ stoodStill = 0 }: Pick<StageFrame, "stoodStill">): number {
    return Math.min(Math.max(0, this.parts.engine.sinceLast - stoodStill), LONGEST_STEP);
  }

  /** Whether the board and every fighter's models are in the last picture drawn, with nothing still loading. */
  get isDrawn(): boolean {
    return this.loaded && this.whole;
  }

  expect(figures: readonly FighterFigure[]): void {
    this.expected = figures;
  }

  get isExpecting(): boolean {
    return this.expected.some((figure) => this.parts.crowd.lacks(figure));
  }

  /** What of the board was in view in the last frame. */
  get storeys(): StoreysInView {
    return this.lastFrame?.storeys ?? GROUND_IN_VIEW;
  }

  /**
   * Whether whoever stands here is drawn. Nobody is before there is a first board: they would hang in the air, and be drawn
   * by shaders that are all made again once its lamps are lit.
   */
  get shows(): (at: Point) => boolean {
    return this.hasBoard ? this.storeys.shows : NOWHERE;
  }

  /** What lies in view to be taken up. */
  get things(): readonly SeenThing[] {
    if (!this.lastFrame) return [];
    const { field, props } = this.lastFrame;
    return field.things.filter(({ at }) => this.shows(at)).flatMap((thing) => props.filter(({ id }) => id === thing.propId).map(({ size }) => ({ at: thing.at, seen: lyingPlace(thing, props).at, size })));
  }

  /** All that glows on this board is lit now. */
  kindle(board: BoardPicture, glowing: readonly GlowingPiece[]): void {
    this.systems.kindle(board, glowing);
  }

  /** Shows the battle as it is now, this many seconds after the last frame; `boardIsComing` while the models of its board load, and `aim` is what the viewer looks at. */
  follow(frame: StageFrame, seconds: number, { boardIsComing, aim }: { readonly boardIsComing: boolean; readonly aim: Point }): void {
    const { field, figureOf } = frame;
    const { crowd, moving } = this.parts;
    this.lastFrame = frame;
    this.boardIsComing = boardIsComing;
    this.hasBoard ||= !boardIsComing;
    const { shows } = this;
    moving.follow(boardSeen(frame), seconds);
    crowd.draw(field.fighters, figureOf, field.clock, { ...field, shows });
    this.underfoot = this.footLights.follow(frame, seconds).filter(({ at }) => shows(at));
    this.spatter.step(seconds, field.board);
    this.powder.step(seconds);
    this.powder.fire(crowd.loosed);
    this.systems.follow(frame, { blood: this.spatter.lying, aim, shows }, seconds);
  }

  /** The light at the feet of those in view. */
  get feet(): readonly FootLight[] {
    return this.underfoot;
  }

  /** The light of lamps and fires on those in view. */
  get lit(): readonly BattleComponents["lit"][] {
    return this.systems.lit;
  }

  /** How everybody in view holds themselves now. */
  get poses(): readonly FighterPose[] {
    const { lastFrame, parts: { crowd }, shows } = this;
    return lastFrame?.field.fighters.filter(({ at }) => shows(at)).flatMap((fighter) => crowd.poseOf(fighter.id, lastFrame.figureOf(fighter)) ?? []) ?? [];
  }

  /** The blood in view, as it flies and lies now, and the prints of whoever has walked through it. */
  get blood(): Spattered {
    const { spatter: { flying, lying }, systems: { prints }, storeys } = this;
    return { flying: storeys.among(flying), lying: storeys.among([...lying, ...prints]) };
  }

  /** The smoke of shots, the sparks and smoke of fires and the streaks behind arrows in view, as they hang in the air now. */
  get smoke(): readonly Puff[] {
    const wakes = this.lastFrame ? this.parts.crowd.wakes(this.lastFrame.field.clock) : [];
    return [...this.systems.smoke, ...this.powder.puffs, ...wakes].filter(({ at }) => this.storeys.shows(at));
  }

  /** Where spots all over a fighter as it is drawn now are in the picture, found there by `onPage`: none for what is behind the viewer. */
  spotsOver(fighterId: string, onPage: (spot: Vector3) => SeenSpot | null): readonly SeenSpot[] {
    const frame = this.lastFrame;
    const fighter = frame?.field.fighters.find(({ id }) => id === fighterId);
    return frame && fighter ? this.parts.crowd.pointsOver(fighterId, frame.figureOf(fighter)).flatMap((point) => onPage(point) ?? []) : [];
  }

  /** Something happened in the battle just now: a blow that wounds spills blood, and whoever it wounds reels. */
  announce(event: BattleMoment): void {
    const { crowd } = this.parts;
    crowd.announce(event);
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
    if (event.type !== "wentBack") return;
    this.spatter.clean();
    this.systems.clean();
    this.powder.clear();
  }

  /** Goes on making ready whoever is needed, once a frame, in a hurry while somebody waits to see the stage: the board comes first, as what is expected would hold up its models. */
  makeReady(stageIsReady: boolean): void {
    const { boardIsComing } = this;
    this.loaded = !boardIsComing && !this.parts.crowd.loading;
    this.parts.crowd.makeReady(boardIsComing ? [] : this.expected, !this.lastFrame?.isUnseen && !(this.loaded && stageIsReady));
  }

  /** The stage has just drawn its picture. */
  drawn(): void {
    // Looking at all there is takes long, so it is asked only until all are there.
    this.whole = this.loaded && (this.whole || this.parts.engine.isWhole());
  }
}
