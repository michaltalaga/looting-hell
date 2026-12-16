import { MeshBuilder, PhysicsAggregate, PhysicsShapeType } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { FighterFigure } from "../fighterFigure";
import type { BakedBody } from "./bakedBody";
import type { FallShow } from "./fallShow";
import type { FighterCrowd } from "./fighterCrowd";
import type { Point } from "../../../domain/battle/point";
import type { BattleEffects, Push } from "./physics/battleEffects";
import { blastPlan } from "./physics/blastPlan";
import type { BlastRule } from "./physics/blastPlan";
import { COLLIDES_WITH, COLLISION } from "./physics/collisionGroups";
import type { EffectsBody } from "./physics/effectsCrowd";

/** How hard the felling blow throws a fighter: metres a second away from the nearest foe, and up. */
const KNOCK_BACK = 3;
const KNOCK_UP = 2.5;
/** The slab under the board that remains land on: deeper than anything falls in one step, and wider than the board by this much each way. */
const GROUND_DEPTH = 1;
const GROUND_MARGIN = 10;

/** Effects that play out falls for a crowd, and each baked body as they see it. */
export interface CrowdEffects {
  readonly effects: BattleEffects;
  bodyOf(body: BakedBody): EffectsBody;
}

/** Makes fresh effects for the crowd; `figureOf` says how a fighter looks. */
export type EffectsFactory = (crowd: FighterCrowd, figureOf: (fighterId: BattleFighterId) => FighterFigure | null) => CrowdEffects;

/** How bombs look: their burst of fire and smoke where they go off, and how they throw and tear the fighters they felled. */
export interface BlastLook {
  burst(at: Point): void;
  readonly rule: BlastRule;
}

/**
 * Fallen fighters thrown as ragdolls by the felling blow, or by the bomb that felled them, landing on the board and
 * against its scenery.
 * Needs physics on the scene. The effects are made anew for a new board, or when a fallen fighter has gone,
 * since a new battle numbers its fighters from the start again.
 */
export class RagdollFalls implements FallShow {
  private readonly scene: Scene;
  private readonly crowd: FighterCrowd;
  private readonly makeEffects: EffectsFactory;
  private current: CrowdEffects;
  private readonly prepared = new Set<BakedBody>();
  private readonly fallen = new Set<BattleFighterId>();
  private standing = new Set<BattleFighterId>();
  private colliders: { mesh: Mesh; body: PhysicsAggregate }[] = [];
  private board: Board | null = null;
  private latest: { state: BattleState; figureOf: (fighter: BattleFighter) => FighterFigure | null } | null = null;
  private readonly blasts: BlastLook;
  /** Bombs gone off since the last frame. */
  private pendingBlasts: Point[] = [];

  constructor(scene: Scene, crowd: FighterCrowd, makeEffects: EffectsFactory, blasts: BlastLook) {
    this.scene = scene;
    this.crowd = crowd;
    this.makeEffects = makeEffects;
    this.blasts = blasts;
    this.current = this.freshEffects();
  }

  blast(at: Point): void {
    this.blasts.burst(at);
    this.pendingBlasts.push(at);
  }

  update(state: BattleState, figureOf: (fighter: BattleFighter) => FighterFigure | null): void {
    this.latest = { state, figureOf };
    const down = state.fighters.filter((fighter) => !isStanding(fighter));
    const newBoard = state.board !== this.board;
    if (newBoard) this.build(state.board);
    // Remains of a fighter no longer down in the battle (gone, or its id given to a new fighter), or on another board: start again.
    const downIds = new Set(down.map((fighter) => fighter.id));
    if (this.fallen.size > 0 && (newBoard || [...this.fallen].some((id) => !downIds.has(id)))) this.clear();
    this.prepareBodies();
    const felled = down.filter((fighter) => this.standing.has(fighter.id) && !this.fallen.has(fighter.id));
    for (const at of this.pendingBlasts.splice(0)) this.blowAway(at, felled.filter((fighter) => !this.fallen.has(fighter.id)));
    for (const fighter of felled) if (!this.fallen.has(fighter.id)) this.fall(fighter, state);
    this.standing = new Set(state.fighters.filter(isStanding).map((fighter) => fighter.id));
  }

  /** Fighters a bomb felled: torn apart near its middle, thrown away from it further off. */
  private blowAway(at: Point, felled: readonly BattleFighter[]): void {
    const targets = felled.map((fighter) => ({ id: fighter.id, x: fighter.at.x, z: fighter.at.z }));
    for (const hit of blastPlan(at, targets, this.blasts.rule)) {
      const shown = hit.kind === "tear" ? this.current.effects.tearApart(hit.id, hit.push) : this.current.effects.throwFighter(hit.id, hit.push);
      if (shown) this.fallen.add(hit.id);
    }
  }

  dispose(): void {
    this.current.effects.dispose();
    this.removeColliders();
  }

  /** Gets the effects ready for each body the crowd has baked, once: the first fall then doesn't stutter. */
  private prepareBodies(): void {
    for (const body of this.crowd.bakedBodies()) {
      if (this.prepared.has(body)) continue;
      this.prepared.add(body);
      this.current.effects.prepare(this.current.bodyOf(body));
    }
  }

  private fall(fighter: BattleFighter, state: BattleState): void {
    if (this.current.effects.throwFighter(fighter.id, knockFrom(fighter, state))) this.fallen.add(fighter.id);
  }

  /** Puts back in the crowd every fighter the effects took over, and starts again with fresh effects. */
  private clear(): void {
    for (const id of this.fallen) this.crowd.show(id);
    this.fallen.clear();
    this.prepared.clear();
    this.current.effects.dispose();
    this.current = this.freshEffects();
  }

  private freshEffects(): CrowdEffects {
    return this.makeEffects(this.crowd, (id) => this.figureOf(id));
  }

  private figureOf(fighterId: BattleFighterId): FighterFigure | null {
    const fighter = this.latest?.state.fighters.find((candidate) => candidate.id === fighterId);
    return fighter && this.latest ? this.latest.figureOf(fighter) : null;
  }

  /** Fixed bodies for the ground and every piece of scenery, as the rules see them: boxes on their footprints. */
  private build(board: Board): void {
    this.board = board;
    this.removeColliders();
    const ground = { area: { x0: -GROUND_MARGIN, z0: -GROUND_MARGIN, x1: board.width + GROUND_MARGIN, z1: board.depth + GROUND_MARGIN }, bottom: -GROUND_DEPTH, height: GROUND_DEPTH };
    for (const block of [ground, ...board.obstacles.map((obstacle) => ({ area: obstacle.area, bottom: 0, height: obstacle.height }))]) {
      const { x0, z0, x1, z1 } = block.area;
      const mesh = MeshBuilder.CreateBox("collider", { width: x1 - x0, height: block.height, depth: z1 - z0 }, this.scene);
      mesh.position.set((x0 + x1) / 2, block.bottom + block.height / 2, (z0 + z1) / 2);
      mesh.isVisible = false;
      mesh.isPickable = false;
      const body = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0 }, this.scene);
      body.shape.filterMembershipMask = COLLISION.world;
      body.shape.filterCollideMask = COLLIDES_WITH.world;
      this.colliders.push({ mesh, body });
    }
  }

  private removeColliders(): void {
    for (const { mesh, body } of this.colliders.splice(0)) {
      body.dispose();
      mesh.dispose();
    }
  }
}

/** The felling blow's push: away from the nearest foe still standing, or backwards from where the fighter faced. */
export function knockFrom(fighter: BattleFighter, state: BattleState): Push {
  const foes = state.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other));
  const nearest = foes.reduce<BattleFighter | null>((best, foe) => (!best || distance(foe, fighter) < distance(best, fighter) ? foe : best), null);
  const away = nearest && distance(nearest, fighter) > 0 ? { x: fighter.at.x - nearest.at.x, z: fighter.at.z - nearest.at.z } : { x: -fighter.facing.x, z: -fighter.facing.z };
  const length = Math.hypot(away.x, away.z) || 1;
  return { x: (away.x / length) * KNOCK_BACK, y: KNOCK_UP, z: (away.z / length) * KNOCK_BACK };
}

function distance(a: BattleFighter, b: BattleFighter): number {
  return Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z);
}
