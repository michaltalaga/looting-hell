import type { Mesh, Scene } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import type { BattleFighter, BattleState } from "../../../../../src/domain/battle/battleState.ts";
import { SeededRandom } from "../../../../../src/infrastructure/random/seededRandom.ts";
import { deathClipsOnly } from "../../../../../src/presentation/battle/babylon/fallShow.ts";
import { FighterCrowd } from "../../../../../src/presentation/battle/babylon/fighterCrowd.ts";
import type { BattleEffects, Push } from "../../../../../src/presentation/battle/babylon/physics/battleEffects.ts";
import { CrowdForEffects } from "../../../../../src/presentation/battle/babylon/physics/crowdForEffects.ts";
import type { EffectsBody } from "../../../../../src/presentation/battle/babylon/physics/effectsCrowd.ts";
import { STANDARD_TUNING } from "../../../../../src/presentation/battle/babylon/physics/effectsTuning.ts";
import { RagdollEffects } from "../../../../../src/presentation/battle/babylon/physics/ragdollEffects.ts";
import { knockFrom, RagdollFalls } from "../../../../../src/presentation/battle/babylon/ragdollFalls.ts";
import { STANDARD_BLAST } from "../../../../../src/presentation/battle/babylon/physics/blastPlan.ts";
import type { Point } from "../../../../../src/domain/battle/point.ts";
import { battleOf, boardOf, fighterOf } from "../../../support/battleFixtures.ts";
import { MAN, modelLibrary, physicsScene, renderFrames, STEP } from "./physicsWorld.ts";

const SOUTH = fighterOf("s1", "south", { at: { x: 10, z: 8 } });
const NORTH = fighterOf("n1", "north", { at: { x: 10, z: 9 } });
const felled = (fighter: BattleFighter): BattleFighter => ({ ...fighter, woundsLeft: 0, activity: "down" });
const BOARD = boardOf({ obstacles: [{ area: { x0: 2, z0: 2, x1: 6, z1: 5 }, height: 3, cover: "heavy", blocksMovement: true }] });

/** Effects that only note what they were asked, and take a fighter over as the real ones do. */
class NotedEffects implements BattleEffects {
  readonly prepared: EffectsBody[] = [];
  readonly thrown: { fighterId: string; push: Push }[] = [];
  readonly torn: { fighterId: string; push: Push }[] = [];
  disposed = false;
  private readonly hide: (id: string) => void;
  constructor(hide: (id: string) => void) {
    this.hide = hide;
  }
  prepare(body: EffectsBody): void {
    this.prepared.push(body);
  }
  throwFighter(fighterId: string, push: Push): boolean {
    this.thrown.push({ fighterId, push });
    this.hide(fighterId);
    return true;
  }
  tearApart(fighterId: string, push: Push): boolean {
    this.torn.push({ fighterId, push });
    this.hide(fighterId);
    return true;
  }
  stats(): ReturnType<BattleEffects["stats"]> {
    return { flyingRagdolls: 0, flyingPieces: 0, lying: 0, bodies: 0, physicsMs: 0, poseMs: 0 };
  }
  dispose(): void {
    this.disposed = true;
  }
}

type Factory = ConstructorParameters<typeof RagdollFalls>[2];

/** Where bombs burst, as the falls asked. */
const bursts: Point[] = [];
const BLASTS = { burst: (at: Point) => void bursts.push(at), rule: STANDARD_BLAST };

/** A factory of noted effects, and every one it made, newest last. */
function noting(): { made: NotedEffects[]; factory: Factory } {
  const made: NotedEffects[] = [];
  return {
    made,
    factory: (crowd, figureOf) => {
      const source = new CrowdForEffects(crowd, figureOf);
      const effects = new NotedEffects((id) => source.hide(id));
      made.push(effects);
      return { effects, bodyOf: (body) => source.bodyOf(body) };
    },
  };
}

/** A crowd that has drawn both fighters once, its body baked, and the falls watching it. */
async function stage(real?: (scene: Scene) => Factory) {
  const scene = await physicsScene();
  const crowd = new FighterCrowd(scene, modelLibrary(scene));
  const { made, factory } = noting();
  const falls = new RagdollFalls(scene, crowd, real?.(scene) ?? factory, BLASTS);
  const figureOf = () => MAN;
  const frame = (state: BattleState) => {
    falls.update(state, figureOf);
    crowd.draw(state.fighters, figureOf, state.clock);
  };
  const standing = battleOf([SOUTH, NORTH], { board: BOARD });
  frame(standing);
  await crowd.settled();
  frame(standing);
  return { scene, crowd, falls, made, frame };
}

const colliders = (scene: Scene) => scene.meshes.filter((mesh): mesh is Mesh => mesh.name === "collider");
/** How many fighters' worth of meshes the crowd draws: every fighter wears the same parts. */
const drawnFighters = (crowd: FighterCrowd) => crowd.casters.reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0) / crowd.casters.length;

describe("ragdoll falls", () => {
  it("lay the ground and the board's scenery down for remains to land on, unseen", async () => {
    const { scene } = await stage();
    expect(colliders(scene)).toHaveLength(2);
    expect(colliders(scene).every((mesh) => !mesh.isVisible && mesh.physicsBody)).toBe(true);
    const scenery = colliders(scene).find((mesh) => mesh.position.y > 0) as Mesh;
    expect(scenery.position.x).toBe(4);
    expect(scenery.position.y).toBe(1.5);
  });

  it("get ready for each body once it is baked, and throw a fighter as it falls, once", async () => {
    const { made, frame, crowd } = await stage();
    const effects = made.at(-1) as NotedEffects;
    expect(effects.prepared).toHaveLength(1);
    const fallen = battleOf([SOUTH, felled(NORTH)], { board: BOARD });
    frame(fallen);
    frame(fallen);
    expect(effects.thrown.map((throw_) => throw_.fighterId)).toEqual(["n1"]);
    // Away from its foe, who stood to the south of it.
    expect(effects.thrown[0]?.push.z).toBeGreaterThan(0);
    expect(drawnFighters(crowd)).toBe(1);
    expect(effects.prepared).toHaveLength(1);
  });

  it("burst a bomb where it went off, tear apart those it felled near its middle and throw those further off away from it, once", async () => {
    const { made, frame, falls } = await stage();
    const effects = made.at(-1) as NotedEffects;
    bursts.splice(0);
    // A bomb at the south fighter's feet fells both; the north one stood a metre further north.
    falls.blast({ x: 10, z: 8 });
    expect(bursts).toEqual([{ x: 10, z: 8 }]);
    const bothDown = battleOf([felled(SOUTH), felled(NORTH)], { board: BOARD });
    frame(bothDown);
    frame(bothDown);
    expect(effects.torn.map((tear) => tear.fighterId)).toEqual(["s1", "n1"]);
    expect(effects.torn[1]?.push.z).toBeGreaterThan(0);
    expect(effects.thrown).toHaveLength(0);
  });

  it("throw fighters a bomb felled far from its middle away from the bomb, east of it here", async () => {
    const { made, frame, falls } = await stage();
    const effects = made.at(-1) as NotedEffects;
    // About three metres west of both: past tearing, within throwing. A bomb far off throws nobody.
    falls.blast({ x: 7, z: 8.5 });
    falls.blast({ x: 100, z: 100 });
    frame(battleOf([felled(SOUTH), felled(NORTH)], { board: BOARD }));
    expect(effects.torn).toHaveLength(0);
    expect(effects.thrown.map((throw_) => throw_.fighterId).sort()).toEqual(["n1", "s1"]);
    expect(effects.thrown.every((throw_) => throw_.push.x > 0)).toBe(true);
  });

  it("never throw a fighter that was already down when first seen", async () => {
    const scene = await physicsScene();
    const crowd = new FighterCrowd(scene, modelLibrary(scene));
    const { made, factory } = noting();
    const falls = new RagdollFalls(scene, crowd, factory, BLASTS);
    falls.update(battleOf([SOUTH, felled(NORTH)], { board: BOARD }), () => MAN);
    expect(made.at(-1)?.thrown).toHaveLength(0);
  });

  it("clear what lies when a fallen fighter is gone, or the board changes, and give the crowd its fighters back", async () => {
    const { made, frame, crowd, scene } = await stage();
    expect(made).toHaveLength(1);
    frame(battleOf([SOUTH, felled(NORTH)], { board: BOARD }));
    const first = made.at(-1) as NotedEffects;
    // The side was cleared and set down again: a new fighter has the fallen one's id.
    frame(battleOf([SOUTH, NORTH], { board: BOARD }));
    expect(first.disposed).toBe(true);
    expect(made).toHaveLength(2);
    expect(drawnFighters(crowd)).toBe(2);
    const second = made.at(-1) as NotedEffects;
    expect(second.prepared).toHaveLength(1);
    // Another board, with nobody fallen: the effects stay as they are.
    frame(battleOf([SOUTH, NORTH], { board: boardOf() }));
    expect(colliders(scene)).toHaveLength(1);
    expect(second.disposed).toBe(false);
    frame(battleOf([SOUTH, felled(NORTH)], { board: boardOf() }));
    frame(battleOf([SOUTH, felled(NORTH)], { board: BOARD }));
    expect(second.disposed).toBe(true);
    expect(colliders(scene)).toHaveLength(2);
  });

  it("throw a real ragdoll that the crowd no longer draws, and take every collider away when disposed", async () => {
    const { scene, frame, falls } = await stage((scene) => (crowd, figureOf) => {
      const source = new CrowdForEffects(crowd, figureOf);
      return { effects: new RagdollEffects(scene, source, new SeededRandom(1), { now: () => 0 }, STANDARD_TUNING, () => STEP), bodyOf: (body) => source.bodyOf(body) };
    });
    frame(battleOf([SOUTH, felled(NORTH)], { board: BOARD }));
    renderFrames(scene, 5);
    expect(scene.transformNodes.some((node) => node.name.startsWith("remains-n1"))).toBe(true);
    falls.dispose();
    expect(colliders(scene)).toHaveLength(0);
  });
});

describe("the felling blow", () => {
  it("throws a fighter away from the nearest foe still standing, and up", () => {
    const far = fighterOf("n2", "north", { at: { x: 0, z: 0 } });
    const push = knockFrom(felled(fighterOf("s1", "south", { at: { x: 10, z: 10 } })), battleOf([fighterOf("n1", "north", { at: { x: 12, z: 10 } }), far]));
    expect(push.x).toBeLessThan(0);
    expect(push.z).toBeCloseTo(0);
    expect(push.y).toBeGreaterThan(0);
  });

  it("throws a fighter with no foe standing back from where it faced", () => {
    const push = knockFrom(felled(fighterOf("s1", "south", { facing: { x: 0, z: 2 } })), battleOf([]));
    expect(push.z).toBeLessThan(0);
    const still = knockFrom(felled(fighterOf("s1", "south", { facing: { x: 0, z: 0 } })), battleOf([]));
    expect(Math.hypot(still.x, still.z)).toBe(0);
  });
});

describe("death clips only", () => {
  it("leaves fallen fighters to the crowd", () => {
    const show = deathClipsOnly(undefined as never, undefined as never);
    show.update(battleOf([]), () => null);
    show.blast({ x: 0, z: 0 });
    show.dispose();
  });
});
