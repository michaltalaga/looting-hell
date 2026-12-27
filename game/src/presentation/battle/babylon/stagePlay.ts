import { Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { BattleFighterId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { BodyPart, StageFrame } from "../boardStage";
import type { FighterFigure } from "../fighterFigure";
import type { FootLight } from "../footLight";
import { FootLights } from "../footLight";
import type { SeenSpot } from "../pickOnBoard";
import { PART_HEIGHTS } from "../pickOnBoard";
import type { StoreysInView } from "../storeysInView";
import { GROUND_IN_VIEW } from "../storeysInView";
import type { Spattered } from "./blood/spatter";
import { Spatter } from "./blood/spatter";
import { spillOf } from "./blood/spill";
import { drawnWhole } from "./drawnWhole";
import type { FighterCrowd } from "./fighterCrowd";
import type { MovingParts } from "./movingParts";
import { boardSeen } from "./movingParts";
import type { Puff } from "./shots/powder";
import { Powder } from "./shots/powder";

/** A frame never moves things on by more than this, in seconds, however long it took. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;

/** The spot this many metres over a place on the board. */
export function over(at: Point, metres: number): Vector3 {
  return new Vector3(at.x, heightOf(at) + metres, at.z);
}

/** Where a part is of a fighter standing here. */
export const partAt = (at: Point, part: BodyPart): Vector3 => over(at, PART_HEIGHTS[part]);

/** What draws the parts of a battle that every look has. */
export interface StageParts {
  readonly scene: Scene;
  readonly crowd: FighterCrowd;
  /** What moves on the board beside the fighters. */
  readonly moving: { follow(...on: Parameters<MovingParts["follow"]>): void };
  readonly footPools: { draw(lights: readonly FootLight[]): void };
}

/**
 * A battle as it goes on on a stage, the same in every look: its fighters and the light at their feet, its houses,
 * the blood its blows spill and the smoke of its shots, and whether all of it is in the picture yet. The stage has the
 * ground, the camera and the light, and draws blood and smoke its own way.
 */
export class StagePlay {
  private readonly spatter = new Spatter();
  private readonly parts: StageParts;
  private readonly footLights = new FootLights();
  private readonly powder = new Powder();
  private lastFrame: StageFrame | null = null;
  private expected: readonly FighterFigure[] = [];
  private loaded = false;
  private whole = false;

  constructor(parts: StageParts) {
    this.parts = parts;
  }

  /** How many seconds this frame moves things on by. */
  get step(): number {
    return Math.min(this.parts.scene.getEngine().getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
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

  /** Shows the battle as it is now, this many seconds after the last frame. */
  follow(frame: StageFrame, seconds: number): void {
    const { state, figureOf } = frame;
    const { crowd, moving, footPools } = this.parts;
    this.lastFrame = frame;
    moving.follow(boardSeen(frame), seconds);
    crowd.draw(state.fighters, figureOf, state.clock, { ...state, shows: this.storeys.shows });
    footPools.draw(this.footLights.follow(frame, seconds));
    this.spatter.step(seconds, state.board);
    this.powder.step(seconds);
    this.powder.fire(crowd.loosed);
  }

  /** The blood in view, as it flies and lies now. */
  get blood(): Spattered {
    const { spatter: { flying, lying }, storeys } = this;
    return { flying: storeys.among(flying), lying: storeys.among(lying) };
  }

  /** The smoke of shots and the streaks behind arrows in view, as they hang in the air now. */
  get smoke(): readonly Puff[] {
    const wakes = this.lastFrame ? this.parts.crowd.wakes(this.lastFrame.state.clock) : [];
    return [...this.powder.puffs, ...wakes].filter(({ at }) => this.storeys.shows(at));
  }

  /** Where spots all over a fighter as it is drawn now are in the picture, found there by `onPage`: none for what is behind the viewer. */
  spotsOver(fighterId: BattleFighterId, onPage: (spot: Vector3) => SeenSpot | null): readonly SeenSpot[] {
    const frame = this.lastFrame;
    const fighter = frame?.state.fighters.find(({ id }) => id === fighterId);
    return frame && fighter ? this.parts.crowd.pointsOver(fighterId, frame.figureOf(fighter)).flatMap((point) => onPage(point) ?? []) : [];
  }

  /** Something happened in the battle just now: a blow that wounds spills blood, and whoever it wounds reels. */
  announce(event: TacticalSessionEvent): void {
    const { crowd } = this.parts;
    crowd.announce(event);
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
    if (event.type !== "wentBack") return;
    this.spatter.clean();
    this.powder.clear();
  }

  /** Goes on making ready whoever is needed, once a frame, in a hurry until the stage is ready: the board comes first, as what is expected would hold up its models. */
  makeReady(boardIsComing: boolean, stageIsReady: boolean): void {
    this.loaded = !boardIsComing && !this.parts.crowd.loading;
    this.parts.crowd.makeReady(boardIsComing ? [] : this.expected, !(this.loaded && stageIsReady));
  }

  /** The stage has just drawn its picture. */
  drawn(): void {
    // Asking after every mesh takes long, so it is asked only until all are there.
    this.whole = this.loaded && (this.whole || drawnWhole(this.parts.scene));
  }
}
