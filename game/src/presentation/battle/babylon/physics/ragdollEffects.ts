import { Matrix, Vector3 } from "@babylonjs/core";
import type { Observer, Scene } from "@babylonjs/core";
import type { RandomSource } from "../../../../domain/ports/randomSource";
import type { BattleEffects, EffectsStats, Push } from "./battleEffects.ts";
import { BodyFrames } from "./bodyFrames.ts";
import { BodyKit } from "./bodyKit.ts";
import type { EffectsBody, EffectsCrowd, WornPart } from "./effectsCrowd.ts";
import { layerSizes } from "./effectsTuning.ts";
import type { EffectsTuning } from "./effectsTuning.ts";
import { partCapsules } from "./partShapes.ts";
import type { PartSimulation } from "./partSimulation.ts";
import type { PoseLayer } from "./poseLayer.ts";
import { Ragdoll } from "./ragdoll.ts";
import { RagdollPose } from "./ragdollPose.ts";
import { RestWatch } from "./restWatch.ts";
import type { RowWriter } from "./rowWriter.ts";
import { bindHead, partFrames } from "./takeover.ts";

/** Reads a clock in milliseconds, for measuring what the effects cost. */
export interface Stopwatch {
  now(): number;
}

type RemainsKind = "ragdoll" | "pieces";

/** Where rehearsal throws happen: far below the board, out of sight and out of the way. */
const REHEARSAL_DEPTH = -1000;

/** A throw nobody sees, run while the battle loads, so the engine has its code ready. */
interface Rehearsal {
  readonly sims: readonly PartSimulation[];
  stepsLeft: number;
}

/** One fighter's remains, in the air (with physics) or lying still (without). */
interface Remains {
  readonly fighterId: string;
  readonly kit: BodyKit;
  readonly kind: RemainsKind;
  /** Each part's frame now, kept after landing so the remains can be hit again. */
  readonly frames: Matrix[];
  readonly writer: RowWriter;
  readonly wears: readonly WornPart[];
  readonly rest: RestWatch;
  sim: PartSimulation | undefined;
  layer: PoseLayer;
  slot: number;
}

/**
 * Battle effects on Babylon's physics: a thrown fighter becomes a ragdoll, a torn one a handful of
 * pieces. Both are drawn from pose textures, so any number of them takes a few draw calls; once
 * still, they lose their physics and lie where they fell at no cost but drawing.
 */
export class RagdollEffects implements BattleEffects {
  private readonly scene: Scene;
  private readonly crowd: EffectsCrowd;
  private readonly random: RandomSource;
  private readonly stopwatch: Stopwatch;
  private readonly tuning: EffectsTuning;
  private readonly stepSeconds: () => number;
  private readonly kits = new Map<EffectsBody, BodyKit>();
  private readonly remains = new Map<string, Remains>();
  /** Oldest first, so the budget puts the oldest to rest. */
  private readonly flying = new Set<Remains>();
  private readonly rehearsals = new Set<Rehearsal>();
  private readonly observers: Observer<Scene>[];
  private stepStarted = 0;
  private physicsMs = 0;
  private poseMs = 0;

  /** `stepSeconds` says how long the physics step that just ran was. */
  constructor(scene: Scene, crowd: EffectsCrowd, random: RandomSource, stopwatch: Stopwatch, tuning: EffectsTuning, stepSeconds: () => number) {
    this.scene = scene;
    this.crowd = crowd;
    this.random = random;
    this.stopwatch = stopwatch;
    this.tuning = tuning;
    this.stepSeconds = stepSeconds;
    this.observers = [
      scene.onBeforePhysicsObservable.add(() => {
        this.stepStarted = this.stopwatch.now();
      }),
      scene.onAfterPhysicsObservable.add(() => this.afterStep()),
      scene.onBeforeRenderObservable.add(() => this.sync()),
    ];
  }

  prepare(body: EffectsBody): void {
    const kit = this.kitFor(body);
    const head = new Vector3();
    const frames = kit.rig.parts.map((part) => {
      bindHead(body, part.fromBone, head);
      return Matrix.Translation(head.x, head.y + REHEARSAL_DEPTH, head.z);
    });
    const sims = (["ragdoll", "pieces"] as const).map((kind) => this.simulate(kit, kind, frames, `rehearsal-${body.id}-${kind}`));
    for (const sim of sims) this.scatter(sim, Vector3.Up());
    this.rehearsals.add({ sims, stepsLeft: this.tuning.rehearsalSteps });
  }

  throwFighter(fighterId: string, push: Push): boolean {
    const known = this.remains.get(fighterId);
    const velocity = new Vector3(push.x, push.y, push.z);
    if (known) {
      this.wake(known).push(velocity);
      return true;
    }
    const pose = this.crowd.poseOf(fighterId);
    if (!pose) return false;
    const kit = this.kitFor(pose.body);
    const frames = partFrames(pose, kit.rig);
    const remains = this.fly(fighterId, kit, "ragdoll", frames, new RagdollPose(pose, kit.rig, frames), pose.wears);
    const spin = Vector3.Cross(Vector3.Up(), velocity).scaleInPlace(this.tuning.tumble);
    for (let part = 0; part < frames.length; part++) remains.sim?.setMotion(part, velocity, spin);
    this.crowd.hide(fighterId);
    return true;
  }

  tearApart(fighterId: string, push: Push): boolean {
    const known = this.remains.get(fighterId);
    const velocity = new Vector3(push.x, push.y, push.z);
    if (known?.kind === "pieces") {
      this.scatter(this.wake(known), velocity);
      return true;
    }
    if (known) {
      this.forget(known);
      this.scatter(this.fly(fighterId, known.kit, "pieces", known.frames, known.kit.piecePose, known.wears).sim!, velocity);
      return true;
    }
    const pose = this.crowd.poseOf(fighterId);
    if (!pose) return false;
    const kit = this.kitFor(pose.body);
    this.scatter(this.fly(fighterId, kit, "pieces", partFrames(pose, kit.rig), kit.piecePose, pose.wears).sim!, velocity);
    this.crowd.hide(fighterId);
    return true;
  }

  stats(): EffectsStats {
    let flyingRagdolls = 0;
    let flyingPieces = 0;
    let bodies = 0;
    for (const remains of this.flying) {
      const parts = remains.sim!.partCount;
      bodies += parts;
      if (remains.kind === "ragdoll") flyingRagdolls++;
      else flyingPieces += parts;
    }
    return { flyingRagdolls, flyingPieces, lying: this.remains.size - this.flying.size, bodies, physicsMs: this.physicsMs, poseMs: this.poseMs };
  }

  dispose(): void {
    for (const observer of this.observers) observer.remove();
    for (const remains of this.flying) remains.sim?.dispose();
    for (const rehearsal of this.rehearsals) for (const sim of rehearsal.sims) sim.dispose();
    this.rehearsals.clear();
    for (const kit of this.kits.values()) kit.dispose();
    this.flying.clear();
    this.remains.clear();
    this.kits.clear();
  }

  private kitFor(body: EffectsBody): BodyKit {
    let kit = this.kits.get(body);
    if (!kit) {
      kit = new BodyKit(this.scene, body, this.tuning.profile, layerSizes(this.tuning));
      this.kits.set(body, kit);
    }
    return kit;
  }

  /** Puts remains in the air with physics, from `frames`, within the budget of remains in the air. */
  private fly(fighterId: string, kit: BodyKit, kind: RemainsKind, frames: Matrix[], writer: RowWriter, wears: readonly WornPart[]): Remains {
    this.makeRoomInTheAir(kind);
    const layers = kind === "ragdoll" ? kit.ragdolls : kit.pieces;
    const remains: Remains = { fighterId, kit, kind, frames, writer, wears, rest: new RestWatch(this.tuning.rest), sim: this.simulate(kit, kind, frames, fighterId), layer: layers.flying, slot: layers.flying.takeSlot(wears)! };
    this.writeRow(remains);
    this.remains.set(fighterId, remains);
    this.flying.add(remains);
    return remains;
  }

  private simulate(kit: BodyKit, kind: RemainsKind, frames: readonly Matrix[], fighterId: string): PartSimulation {
    const name = `remains-${fighterId}`;
    if (kind === "ragdoll") return new Ragdoll(this.scene, name, kit.rig, kit.spans, frames);
    return new BodyFrames(this.scene, name, frames, partCapsules(this.scene, kit.rig, kit.spans), kit.rig.parts.map((part) => part.spec.mass), "piece");
  }

  private makeRoomInTheAir(kind: RemainsKind): void {
    const cap = kind === "ragdoll" ? this.tuning.flyingRagdolls : this.tuning.flyingPieces;
    const same = [...this.flying].filter((remains) => remains.kind === kind);
    for (const oldest of same.slice(0, Math.max(0, same.length - cap + 1))) this.land(oldest);
  }

  /** Gives lying remains their physics back, or keeps flying ones in the air longer. */
  private wake(remains: Remains): PartSimulation {
    remains.rest.restart();
    if (remains.sim) return remains.sim;
    this.forget(remains);
    return this.fly(remains.fighterId, remains.kit, remains.kind, remains.frames, remains.writer, remains.wears).sim!;
  }

  private scatter(sim: PartSimulation, push: Vector3): void {
    const speed = push.length() * this.tuning.scatter;
    for (let part = 0; part < sim.partCount; part++) {
      sim.setMotion(part, push.add(this.randomDirection().scaleInPlace(speed)), this.randomDirection().scaleInPlace(this.tuning.pieceSpin * this.random.next()));
    }
  }

  private randomDirection(): Vector3 {
    const height = 2 * this.random.next() - 1;
    const angle = 2 * Math.PI * this.random.next();
    const across = Math.sqrt(1 - height * height);
    return new Vector3(across * Math.cos(angle), height, across * Math.sin(angle));
  }

  private afterStep(): void {
    this.physicsMs = this.stopwatch.now() - this.stepStarted;
    const started = this.stopwatch.now();
    const seconds = this.stepSeconds();
    let landings = 0;
    for (const remains of [...this.flying]) {
      const sim = remains.sim!;
      sim.framesInto(remains.frames);
      this.writeRow(remains);
      const state = remains.rest.check(seconds, sim.topSpeed());
      if (state === "calm") sim.calm();
      if (state === "rest" && landings < this.tuning.landingsPerStep) {
        this.land(remains);
        landings++;
      }
    }
    this.poseMs = this.stopwatch.now() - started;
    this.endRehearsals();
  }

  private endRehearsals(): void {
    for (const rehearsal of this.rehearsals) {
      if (--rehearsal.stepsLeft > 0) continue;
      for (const sim of rehearsal.sims) sim.dispose();
      this.rehearsals.delete(rehearsal);
    }
  }

  /** Takes remains' physics away: they lie as they are, drawn from the layer of still remains. */
  private land(remains: Remains): void {
    remains.sim?.dispose();
    remains.sim = undefined;
    remains.layer.freeSlot(remains.slot);
    this.flying.delete(remains);
    const lying = remains.kind === "ragdoll" ? remains.kit.ragdolls.lying : remains.kit.pieces.lying;
    let slot = lying.takeSlot(remains.wears);
    if (slot === undefined) {
      this.forget(this.oldestLyingIn(lying)!);
      slot = lying.takeSlot(remains.wears)!;
    }
    remains.layer = lying;
    remains.slot = slot;
    this.writeRow(remains);
  }

  private oldestLyingIn(layer: PoseLayer): Remains | undefined {
    for (const remains of this.remains.values()) if (remains.layer === layer && !remains.sim) return remains;
    return undefined;
  }

  /** Takes remains off the board altogether. */
  private forget(remains: Remains): void {
    remains.sim?.dispose();
    remains.sim = undefined;
    remains.layer.freeSlot(remains.slot);
    this.flying.delete(remains);
    this.remains.delete(remains.fighterId);
  }

  private writeRow(remains: Remains): void {
    remains.writer.write(remains.frames, remains.layer.rows, remains.layer.offsetOf(remains.slot));
    remains.layer.rowsChanged();
  }

  private sync(): void {
    for (const kit of this.kits.values()) for (const layer of kit.layers) layer.sync();
  }
}
