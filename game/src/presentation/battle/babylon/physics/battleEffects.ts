import type { EffectsBody } from "./effectsCrowd.ts";

/** A change of velocity, in metres a second along each axis of the board (y is up). */
export interface Push {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** How much the effects are doing now and what it costs. */
export interface EffectsStats {
  /** Ragdolls in the air. */
  readonly flyingRagdolls: number;
  /** Pieces in the air, counted one by one. */
  readonly flyingPieces: number;
  /** Fighters' remains lying still: no physics, drawn as they fell. */
  readonly lying: number;
  /** Physics bodies the engine moves now. */
  readonly bodies: number;
  /** The last physics step, in milliseconds. */
  readonly physicsMs: number;
  /** Turning the last step's bodies into poses to draw, in milliseconds. */
  readonly poseMs: number;
}

/**
 * Plays out on screen what the battle's rules decided: fighters thrown or blown apart. Only for
 * show: where remains land changes nothing in the game.
 */
export interface BattleEffects {
  /**
   * Gets ready for fighters of `body` ahead of time, while the battle loads: builds what draws
   * their remains and runs the physics once, so the first blast doesn't stutter.
   */
  prepare(body: EffectsBody): void;
  /** Throws a fighter as a ragdoll, or pushes its remains again. False for a fighter nobody draws. */
  throwFighter(fighterId: string, push: Push): boolean;
  /** Blows a fighter, or its remains, apart into pieces. False for a fighter nobody draws. */
  tearApart(fighterId: string, push: Push): boolean;
  stats(): EffectsStats;
  dispose(): void;
}
