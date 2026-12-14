// Two warbands of animated fighters on miniature-style bases. Some patrol,
// some take cover, some shoot. Click one to select it, click the ground to move.
//
// The fighter model is Babylon.js's public "Xbot" sample (a Mixamo mannequin
// with idle, walk and run animations), loaded from Babylon's asset CDN. It is a
// stand-in for real fighter art.

import {
  AbstractMesh,
  Animation,
  AnimationGroup,
  AssetContainer,
  Color3,
  LoadAssetContainerAsync,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  type PickingInfo,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import type { Atmosphere } from "./atmosphere";
import { Effects } from "./effects";
import { makeRng } from "./noise";
import { MAX_LIGHTS } from "./textures";

const MODEL_URL = "https://assets.babylonjs.com/meshes/Xbot.glb";
const WALK_SPEED = 1.45;
const RUN_SPEED = 3.7;
const MOVE_RANGE = 6;
const LOOPS = ["idle", "walk", "run", "sneak_pose"] as const;
type LoopName = (typeof LOOPS)[number];

/** Added to a fighter's heading if the model's front isn't +Z. */
const MODEL_YAW = 0;

/** Below this blend weight a loop is stopped: a stopped loop costs no CPU time. */
const MIN_LOOP_WEIGHT = 0.01;
/** How fast loops blend into each other (per second). */
const BLEND_RATE = 7;

/** True when an animation track only ever holds the bone's rest value. */
function isRestTrack(anim: Animation, target: unknown): boolean {
  const rest = (target as Record<string, unknown> | null)?.[anim.targetProperty] as
    | { equalsWithEpsilon?(other: unknown, eps: number): boolean }
    | undefined;
  if (!rest?.equalsWithEpsilon) return false;
  return anim.getKeys().every((k) => rest.equalsWithEpsilon!(k.value, 1e-4));
}

/** Finger joints: a few pixels across at battle-camera distance, so not animated. */
const FINGER_BONE = /Hand(Thumb|Index|Middle|Ring|Pinky)/;

/**
 * Mixamo clips key every bone's position, rotation and scale, but most of those
 * tracks never move, and each one costs CPU time per fighter per frame. Drop the
 * clips we don't use, every track that only repeats the bone's rest value
 * (blending falls back to the rest value anyway), and the finger tracks.
 */
function trimAnimations(container: AssetContainer): void {
  for (const ag of [...container.animationGroups]) {
    ag.stop();
    if (!LOOPS.includes(ag.name as LoopName)) {
      container.animationGroups.splice(container.animationGroups.indexOf(ag), 1);
      ag.dispose();
      continue;
    }
    for (const ta of [...ag.targetedAnimations]) {
      const bone = (ta.target as { name?: string } | null)?.name ?? "";
      if (FINGER_BONE.test(bone) || isRestTrack(ta.animation, ta.target)) ag.removeTargetedAnimation(ta.animation);
    }
  }
}

const TEAMS = [
  { rim: new Color3(1.0, 0.28, 0.12), cloth: new Color3(0.42, 0.06, 0.04), home: -1 },
  { rim: new Color3(0.35, 0.9, 0.8), cloth: new Color3(0.1, 0.22, 0.21), home: 1 },
];

export interface CasterHooks {
  addCaster(m: AbstractMesh, moving?: boolean): void;
  removeCaster(m: AbstractMesh): void;
}

interface Fighter {
  id: number;
  team: number;
  node: TransformNode;
  disposables: { dispose(): void }[];
  casters: AbstractMesh[];
  anims: Partial<Record<LoopName, AnimationGroup>>;
  weights: Record<LoopName, number>;
  rest: LoopName;
  yaw: number;
  target: Vector3 | null;
  running: boolean;
  patrol: Vector3[] | null;
  patrolIdx: number;
  wait: number;
  shooter: boolean;
  shotTimer: number;
  aimAt: Fighter | null;
  aimTime: number;
  rim: AbstractMesh;
}

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

export class Fighters {
  private container: AssetContainer | null = null;
  private fighters: Fighter[] = [];
  private selected: Fighter | null = null;
  private nextId = 0;
  private rng = makeRng(777);
  private effects: Effects;
  private teamMats: { surface: PBRMaterial; joints: PBRMaterial; rim: StandardMaterial }[];
  private selectedRim: StandardMaterial;
  private baseMat: PBRMaterial;
  private steel: PBRMaterial;
  // Hidden source meshes. Every fighter's base, rim and weapon is an instance of
  // one of these, so all of them together cost one draw call per source.
  private baseSource: Mesh;
  private rimSources: Mesh[];
  private weaponSources: Record<"sword" | "gun", Mesh>;
  private selectRing: Mesh;
  private rangeRing: Mesh;
  private marker: Mesh;
  private markerLife = 0;
  private time = 0;
  modelError: string | null = null;

  constructor(
    private scene: Scene,
    atmo: Atmosphere,
    private hooks: CasterHooks,
  ) {
    this.effects = new Effects(scene, atmo);

    this.teamMats = TEAMS.map((t, i) => {
      const surface = new PBRMaterial(`team${i}-cloth`, scene);
      surface.albedoColor = t.cloth;
      surface.metallic = 0.1;
      surface.roughness = 0.62;
      surface.maxSimultaneousLights = MAX_LIGHTS;
      const joints = new PBRMaterial(`team${i}-iron`, scene);
      joints.albedoColor = new Color3(0.09, 0.085, 0.08);
      joints.metallic = 0.9;
      joints.roughness = 0.35;
      joints.maxSimultaneousLights = MAX_LIGHTS;
      const rim = new StandardMaterial(`team${i}-rim`, scene);
      rim.emissiveColor = t.rim.scale(1.4);
      rim.disableLighting = true;
      return { surface, joints, rim };
    });
    this.selectedRim = new StandardMaterial("selectedRim", scene);
    this.selectedRim.emissiveColor = new Color3(3, 2.6, 1.8);
    this.selectedRim.disableLighting = true;

    this.baseMat = new PBRMaterial("base", scene);
    this.baseMat.albedoColor = new Color3(0.06, 0.055, 0.05);
    this.baseMat.metallic = 0;
    this.baseMat.roughness = 0.7;
    this.baseMat.maxSimultaneousLights = MAX_LIGHTS;

    this.steel = new PBRMaterial("steel", scene);
    this.steel.albedoColor = new Color3(0.55, 0.55, 0.56);
    this.steel.metallic = 0.95;
    this.steel.roughness = 0.3;
    this.steel.maxSimultaneousLights = MAX_LIGHTS;

    this.baseSource = MeshBuilder.CreateCylinder("baseSource", { height: 0.05, diameter: 0.8, tessellation: 32 }, scene);
    this.baseSource.material = this.baseMat;
    this.rimSources = this.teamMats.map((m, i) => {
      const rim = MeshBuilder.CreateTorus(`rimSource${i}`, { diameter: 0.8, thickness: 0.045, tessellation: 40 }, scene);
      rim.material = m.rim;
      return rim;
    });
    this.weaponSources = { sword: this.makeWeapon("sword"), gun: this.makeWeapon("gun") };
    for (const src of [this.baseSource, ...this.rimSources, this.weaponSources.sword, this.weaponSources.gun]) {
      src.isPickable = false;
      src.receiveShadows = true;
      src.isVisible = false; // hides only the source; its instances still draw
    }
    this.selectRing = MeshBuilder.CreateTorus("selectRing", { diameter: 0.8, thickness: 0.05, tessellation: 40 }, scene);
    this.selectRing.material = this.selectedRim;
    this.selectRing.isPickable = false;
    this.selectRing.setEnabled(false);

    const ringMat = new StandardMaterial("rangeRing", scene);
    ringMat.emissiveColor = new Color3(0.9, 0.75, 0.5);
    ringMat.disableLighting = true;
    ringMat.alpha = 0.55;
    this.rangeRing = MeshBuilder.CreateTorus("rangeRing", { diameter: MOVE_RANGE * 2, thickness: 0.05, tessellation: 128 }, scene);
    this.rangeRing.material = ringMat;
    this.rangeRing.isPickable = false;
    this.rangeRing.position.y = 0.04;
    this.rangeRing.setEnabled(false);

    const markerMat = new StandardMaterial("marker", scene);
    markerMat.emissiveColor = new Color3(2, 1.8, 1.4);
    markerMat.disableLighting = true;
    this.marker = MeshBuilder.CreateTorus("marker", { diameter: 0.7, thickness: 0.06, tessellation: 40 }, scene);
    this.marker.material = markerMat;
    this.marker.isPickable = false;
    this.marker.setEnabled(false);
  }

  async load(): Promise<void> {
    try {
      this.container = await LoadAssetContainerAsync(MODEL_URL, this.scene);
      const tracks = () => this.container!.animationGroups.reduce((n, ag) => n + ag.targetedAnimations.length, 0);
      const before = tracks();
      trimAnimations(this.container);
      console.info(`[fighters] animation tracks: ${before} → ${tracks()} (${this.container.animationGroups.length} loops kept)`);
    } catch (e) {
      this.modelError = "Fighter model could not be loaded; showing placeholder capsules.";
      console.warn("[fighters] model load failed", e);
    }
  }

  get count(): number {
    return this.fighters.length;
  }

  setCount(total: number): void {
    this.select(null);
    for (const f of this.fighters) this.disposeFighter(f);
    this.fighters = [];
    const perTeam = Math.round(total / 2);
    for (let i = 0; i < perTeam; i++) {
      this.fighters.push(this.spawn(0, i));
      this.fighters.push(this.spawn(1, i));
    }
  }

  private disposeFighter(f: Fighter): void {
    for (const m of f.casters) this.hooks.removeCaster(m);
    for (const d of f.disposables) d.dispose();
    f.node.dispose();
  }

  private makeWeapon(kind: "sword" | "gun"): Mesh {
    const s = this.scene;
    let parts: Mesh[];
    if (kind === "sword") {
      const blade = MeshBuilder.CreateBox("blade", { width: 0.05, height: 0.85, depth: 0.012 }, s);
      blade.position.y = 0.52;
      const guard = MeshBuilder.CreateBox("guard", { width: 0.22, height: 0.035, depth: 0.04 }, s);
      guard.position.y = 0.09;
      const grip = MeshBuilder.CreateCylinder("grip", { height: 0.17, diameter: 0.035, tessellation: 8 }, s);
      const pommel = MeshBuilder.CreateSphere("pommel", { diameter: 0.055, segments: 6 }, s);
      pommel.position.y = -0.09;
      parts = [blade, guard, grip, pommel];
    } else {
      const barrel = MeshBuilder.CreateCylinder("barrel", { height: 0.85, diameter: 0.035, tessellation: 8 }, s);
      barrel.position.y = 0.38;
      const stock = MeshBuilder.CreateBox("stock", { width: 0.05, height: 0.42, depth: 0.1 }, s);
      stock.position.y = -0.1;
      parts = [barrel, stock];
    }
    const merged = Mesh.MergeMeshes(parts, true, true)!;
    merged.material = this.steel;
    merged.isPickable = false;
    return merged;
  }

  private spawn(team: number, slot: number): Fighter {
    const scene = this.scene;
    const rng = this.rng;
    const id = this.nextId++;
    const t = TEAMS[team];
    const node = new TransformNode(`fighter${id}`, scene);
    const col = slot % 3;
    const row = Math.floor(slot / 3);
    const x = t.home * (7.5 + row * 1.7 + (rng() - 0.5) * 0.4);
    const z = -2.4 + col * 2.4 + (rng() - 0.5) * 0.5;
    node.position.set(x, 0, z);

    const shooter = slot % 3 === 2;
    const rest: LoopName = !shooter && rng() < 0.25 ? "sneak_pose" : "idle";
    const f: Fighter = {
      id,
      team,
      node,
      disposables: [],
      casters: [],
      anims: {},
      weights: { idle: 0, walk: 0, run: 0, sneak_pose: 0 },
      rest,
      yaw: t.home < 0 ? Math.PI / 2 : -Math.PI / 2,
      target: null,
      running: false,
      patrol: null,
      patrolIdx: 0,
      wait: rng() * 3,
      shooter,
      shotTimer: 1 + rng() * 4,
      aimAt: null,
      aimTime: 0,
      rim: null as unknown as Mesh,
    };

    const weapon = this.weaponSources[shooter ? "gun" : "sword"].createInstance(`weapon${id}`);
    weapon.isPickable = false;
    f.casters.push(weapon);

    if (this.container) {
      const entries = this.container.instantiateModelsToScene((n) => `f${id}:${n}`, false, { doNotInstantiate: true });
      f.disposables.push(entries);
      for (const rn of entries.rootNodes) {
        rn.parent = node;
        if (rn instanceof TransformNode) rn.position.y = 0.05;
      }
      for (const m of node.getChildMeshes(false)) {
        if (m === weapon) continue;
        const matName = m.material?.name ?? "";
        m.material = matName.includes("Joints") ? this.teamMats[team].joints : this.teamMats[team].surface;
        m.isPickable = false;
        m.receiveShadows = true;
        f.casters.push(m);
      }
      for (const ag of entries.animationGroups) {
        ag.stop();
        const key = LOOPS.find((n) => ag.name === n || ag.name.endsWith(`:${n}`));
        if (key) f.anims[key] = ag;
      }
      // Only the resting loop plays; others start when they blend in.
      this.setLoopWeight(f, rest, 1);
      this.blendOnlyWhenNeeded(f);
      const restLoop = f.anims[rest];
      restLoop?.goToFrame(restLoop.from + rng() * (restLoop.to - restLoop.from));
      const hand = node.getDescendants(false).find((n) => n.name.endsWith("mixamorig:RightHand")) as TransformNode | undefined;
      if (hand) {
        weapon.parent = hand;
        hand.computeWorldMatrix(true);
        const sc = hand.absoluteScaling;
        weapon.scaling.set(1 / Math.abs(sc.x), 1 / Math.abs(sc.y), 1 / Math.abs(sc.z));
        weapon.position.set(0, 0.075 / Math.abs(sc.y), 0.03 / Math.abs(sc.z));
        weapon.rotation.set(Math.PI / 2, 0, 0);
      } else {
        weapon.parent = node;
        weapon.position.set(0.3, 0.9, 0.1);
      }
    } else {
      const body = MeshBuilder.CreateCapsule(`body${id}`, { height: 1.8, radius: 0.28 }, scene);
      body.parent = node;
      body.position.y = 0.95;
      body.material = this.teamMats[team].surface;
      body.isPickable = false;
      f.casters.push(body);
      weapon.parent = node;
      weapon.position.set(0.35, 1.0, 0.15);
    }

    // The base is 5 cm tall, so it isn't worth a place in the shadow map.
    const base = this.baseSource.createInstance(`base${id}`);
    base.parent = node;
    base.position.y = 0.025;
    base.isPickable = false;
    const rim = this.rimSources[team].createInstance(`rim${id}`);
    rim.parent = node;
    rim.position.y = 0.05;
    rim.isPickable = false;
    f.rim = rim;

    const pick = MeshBuilder.CreateCylinder(`pick${id}`, { height: 1.9, diameter: 0.9, tessellation: 8 }, scene);
    pick.parent = node;
    pick.position.y = 0.95;
    pick.isVisible = false;
    pick.metadata = { pick: "fighter", fighterId: id };

    for (const m of f.casters) this.hooks.addCaster(m, true);

    if (!shooter && rng() < 0.55) {
      const p2 = new Vector3(x - t.home * (3 + rng() * 3), 0, clamp(z + (rng() - 0.5) * 3, -3.4, 3.4));
      f.patrol = [node.position.clone(), p2];
    }
    return f;
  }

  onTap(hit: PickingInfo | null): void {
    const mesh = hit?.pickedMesh;
    if (!hit || !mesh) return;
    const meta = mesh.metadata as { pick?: string; fighterId?: number } | null;
    if (meta?.pick === "fighter") {
      const f = this.fighters.find((x) => x.id === meta.fighterId) ?? null;
      this.select(f === this.selected ? null : f);
    } else if (meta?.pick === "ground" && this.selected && hit.pickedPoint) {
      this.moveTo(this.selected, hit.pickedPoint);
    }
  }

  private select(f: Fighter | null): void {
    // Rims are shared instances, so selection hides the team rim and shows a
    // separate highlight ring instead of changing the rim's material.
    if (this.selected) this.selected.rim.isVisible = true;
    this.selected = f;
    if (f) {
      f.rim.isVisible = false;
      this.selectRing.parent = f.node;
      this.selectRing.position.set(0, 0.05, 0);
      this.selectRing.setEnabled(true);
      this.rangeRing.parent = f.node;
      this.rangeRing.position.set(0, 0.04, 0);
      this.rangeRing.setEnabled(true);
    } else {
      this.selectRing.parent = null;
      this.selectRing.setEnabled(false);
      this.rangeRing.parent = null;
      this.rangeRing.setEnabled(false);
    }
  }

  /** Sets a loop's blend weight. Loops at (near) zero weight are stopped, so they cost nothing. */
  private setLoopWeight(f: Fighter, name: LoopName, weight: number): void {
    const ag = f.anims[name];
    if (!ag) return;
    if (weight < MIN_LOOP_WEIGHT) {
      f.weights[name] = 0;
      if (ag.isPlaying) ag.stop();
      return;
    }
    f.weights[name] = weight;
    ag.weight = weight;
    if (!ag.isPlaying) ag.start(true, 1);
  }

  /**
   * Weighted blending costs CPU time even at full weight. A fighter running a
   * single loop at full weight plays it unweighted (weight -1); blending comes
   * back as soon as a second loop starts.
   */
  private blendOnlyWhenNeeded(f: Fighter): void {
    const playing = LOOPS.filter((n) => f.weights[n] > 0 && f.anims[n]);
    for (const n of playing) {
      f.anims[n]!.weight = playing.length === 1 && f.weights[n] === 1 ? -1 : f.weights[n];
    }
  }

  private moveTo(f: Fighter, p: Vector3): void {
    const target = new Vector3(clamp(p.x, -21.5, 21.5), 0, clamp(p.z, -8.5, 8.5));
    const dist = Vector3.Distance(target, f.node.position);
    f.target = target;
    f.running = dist > 4;
    f.patrol = null;
    f.aimAt = null;
    this.marker.position.set(target.x, 0.04, target.z);
    this.marker.setEnabled(true);
    this.markerLife = 1.2;
  }

  private fire(f: Fighter, target: Fighter): void {
    const rng = this.rng;
    const fwd = new Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
    const muzzle = f.node.position.add(fwd.scale(0.75)).add(new Vector3(0, 1.35, 0));
    const hit = target.node.position.add(new Vector3((rng() - 0.5) * 0.5, 0.9 + rng() * 0.6, (rng() - 0.5) * 0.5));
    this.effects.shot(muzzle, hit);
  }

  private updateShooter(f: Fighter, dt: number): void {
    if (f.aimAt) {
      const to = f.aimAt.node.position.subtract(f.node.position);
      const desired = Math.atan2(to.x, to.z);
      f.yaw += angleDiff(f.yaw, desired) * Math.min(1, dt * 6);
      f.aimTime -= dt;
      if (f.aimTime <= 0 && Math.abs(angleDiff(f.yaw, desired)) < 0.12) {
        this.fire(f, f.aimAt);
        f.aimAt = null;
        f.shotTimer = 2.5 + this.rng() * 3.5;
      }
      return;
    }
    f.shotTimer -= dt;
    if (f.shotTimer > 0) return;
    const enemies = this.fighters.filter((o) => o.team !== f.team && Vector3.Distance(o.node.position, f.node.position) < 32);
    if (enemies.length === 0) {
      f.shotTimer = 1;
      return;
    }
    f.aimAt = enemies[Math.floor(this.rng() * enemies.length)];
    f.aimTime = 0.5;
  }

  update(dt: number): void {
    this.time += dt;
    for (const f of this.fighters) {
      let moving = false;
      if (f.target) {
        const to = f.target.subtract(f.node.position);
        to.y = 0;
        const dist = to.length();
        if (dist < 0.06) {
          f.target = null;
          f.wait = 1 + this.rng() * 3;
        } else {
          const speed = f.running ? RUN_SPEED : WALK_SPEED;
          to.scaleInPlace(1 / dist);
          f.yaw += angleDiff(f.yaw, Math.atan2(to.x, to.z)) * Math.min(1, dt * 10);
          f.node.position.addInPlace(to.scale(Math.min(dist, speed * dt)));
          moving = true;
        }
      } else if (f.patrol) {
        f.wait -= dt;
        if (f.wait <= 0) {
          f.patrolIdx = (f.patrolIdx + 1) % f.patrol.length;
          f.target = f.patrol[f.patrolIdx].clone();
          f.running = false;
        }
      }
      if (f.shooter && !moving) this.updateShooter(f, dt);
      f.node.rotation.y = f.yaw + MODEL_YAW;

      const want: LoopName = moving ? (f.running ? "run" : "walk") : f.aimAt ? "idle" : f.rest;
      const k = Math.min(1, dt * BLEND_RATE);
      let blending = false;
      for (const name of LOOPS) {
        const goal = name === want ? 1 : 0;
        const current = f.weights[name];
        if (current === goal) continue;
        const next = current + (goal - current) * k;
        this.setLoopWeight(f, name, Math.abs(goal - next) < MIN_LOOP_WEIGHT ? goal : next);
        blending = true;
      }
      if (blending) this.blendOnlyWhenNeeded(f);
    }

    if (this.selected) {
      const s = 1 + Math.sin(this.time * 5) * 0.06;
      this.selectRing.scaling.set(s, 1, s);
    }
    if (this.markerLife > 0) {
      this.markerLife -= dt;
      this.marker.visibility = Math.max(0, this.markerLife / 1.2);
      this.marker.scaling.setAll(1 + (1.2 - this.markerLife) * 0.5);
      if (this.markerLife <= 0) this.marker.setEnabled(false);
    }
    this.effects.update(dt);
  }
}
