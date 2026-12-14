// The Babylon provider of FighterRenderer. Fighters are drawn as batches:
// every body part, base, rim and weapon kind is one draw call for all fighters
// together, wherever they stand. Each frame it rebuilds the batches from the
// fighters the camera can see, so off-screen fighters cost (almost) nothing.

import {
  type Camera,
  Frustum,
  Matrix,
  Mesh,
  MeshBuilder,
  type Plane,
  Quaternion,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import type { FighterAppearance, FighterPose, FighterRenderer, FighterVisual, WeaponKind } from "../fighterView";
import type { CasterHooks } from "./casterHooks";
import type { CrowdBody, PoseAnimator } from "./crowdBody";
import { InstanceBatch } from "./instanceBatch";
import type { CrowdMaterials } from "./teamLook";

const BASE_HEIGHT = 0.05;
const BASE_DIAMETER = 0.8;
const RIM_THICKNESS = 0.045;
const SELECTED_RIM_THICKNESS = 0.05;
const SELECTED_PULSE_SPEED = 5;
const SELECTED_PULSE_SIZE = 0.06;
/** A fighter fits in a sphere this big around its middle. */
const FIGHTER_MID_HEIGHT = 0.9;
const FIGHTER_RADIUS = 1.2;
/** Extra margin so fighters just off screen still cast their shadow into view. */
const SHADOW_MARGIN = 1.5;
/** Tap target: an upright cylinder around the fighter. */
const PICK_RADIUS = 0.45;
const PICK_HEIGHT = 1.9;

class CrowdFighter<A extends PoseAnimator> implements FighterVisual {
  x = 0;
  z = 0;
  yaw = 0;
  selected = false;

  constructor(
    readonly appearance: FighterAppearance,
    readonly pickId: number,
    readonly animator: A,
    private readonly onDispose: (f: CrowdFighter<A>) => void,
  ) {}

  place(x: number, z: number, yaw: number): void {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
  }

  setPose(pose: FighterPose): void {
    this.animator.setPose(pose);
  }

  setSelected(selected: boolean): void {
    this.selected = selected;
  }

  dispose(): void {
    this.onDispose(this);
  }
}

function makeWeapon(kind: WeaponKind, scene: Scene): Mesh {
  let parts: Mesh[];
  if (kind === "sword") {
    const blade = MeshBuilder.CreateBox("blade", { width: 0.05, height: 0.85, depth: 0.012 }, scene);
    blade.position.y = 0.52;
    const guard = MeshBuilder.CreateBox("guard", { width: 0.22, height: 0.035, depth: 0.04 }, scene);
    guard.position.y = 0.09;
    const grip = MeshBuilder.CreateCylinder("grip", { height: 0.17, diameter: 0.035, tessellation: 8 }, scene);
    const pommel = MeshBuilder.CreateSphere("pommel", { diameter: 0.055, segments: 6 }, scene);
    pommel.position.y = -0.09;
    parts = [blade, guard, grip, pommel];
  } else {
    const barrel = MeshBuilder.CreateCylinder("barrel", { height: 0.85, diameter: 0.035, tessellation: 8 }, scene);
    barrel.position.y = 0.38;
    const stock = MeshBuilder.CreateBox("stock", { width: 0.05, height: 0.42, depth: 0.1 }, scene);
    stock.position.y = -0.1;
    parts = [barrel, stock];
  }
  const weapon = Mesh.MergeMeshes(parts, true, true)!;
  weapon.name = kind;
  return weapon;
}


/** Distance along the ray to an upright cylinder at (x, z), or null if missed. */
function rayHitsCylinder(origin: Vector3, dir: Vector3, x: number, z: number): number | null {
  const ox = origin.x - x;
  const oz = origin.z - z;
  const a = dir.x * dir.x + dir.z * dir.z;
  const b = 2 * (ox * dir.x + oz * dir.z);
  const c = ox * ox + oz * oz - PICK_RADIUS * PICK_RADIUS;
  let near = -Infinity;
  let far = Infinity;
  if (a > 1e-9) {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    near = (-b - root) / (2 * a);
    far = (-b + root) / (2 * a);
  } else if (c > 0) {
    return null;
  }
  if (Math.abs(dir.y) > 1e-9) {
    const t0 = -origin.y / dir.y;
    const t1 = (PICK_HEIGHT - origin.y) / dir.y;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
  } else if (origin.y < 0 || origin.y > PICK_HEIGHT) {
    return null;
  }
  if (near > far || far < 0) return null;
  return Math.max(near, 0);
}

export class CrowdRenderer<A extends PoseAnimator> implements FighterRenderer {
  private readonly fighters = new Set<CrowdFighter<A>>();
  private readonly bases: InstanceBatch;
  private readonly rims: InstanceBatch[];
  private readonly selectedRims: InstanceBatch;
  private readonly weapons: Record<WeaponKind, InstanceBatch>;
  private readonly frustum: Plane[] = Frustum.GetPlanes(Matrix.Identity());
  private time = 0;
  // Scratch values, reused every frame.
  private readonly placement = new Matrix();
  private readonly world = new Matrix();
  private readonly rotation = new Quaternion();
  private readonly scale = new Vector3(1, 1, 1);
  private readonly position = new Vector3();
  private readonly centre = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    hooks: CasterHooks,
    materials: CrowdMaterials,
    private readonly body: CrowdBody<A>,
  ) {
    const base = MeshBuilder.CreateCylinder("base", { height: BASE_HEIGHT, diameter: BASE_DIAMETER, tessellation: 32 }, scene);
    base.material = materials.base;
    this.bases = new InstanceBatch([base]);
    const rims = materials.teams.map((m, i) => {
      const rim = MeshBuilder.CreateTorus(`rim${i}`, { diameter: BASE_DIAMETER, thickness: RIM_THICKNESS, tessellation: 40 }, scene);
      rim.material = m.rim;
      return rim;
    });
    this.rims = rims.map((rim) => new InstanceBatch([rim]));
    const selected = MeshBuilder.CreateTorus("selectedRim", { diameter: BASE_DIAMETER, thickness: SELECTED_RIM_THICKNESS, tessellation: 40 }, scene);
    selected.material = materials.selectedRim;
    this.selectedRims = new InstanceBatch([selected]);

    const sword = makeWeapon("sword", scene);
    const gun = makeWeapon("gun", scene);
    for (const w of [sword, gun]) w.material = materials.steel;
    this.weapons = { sword: new InstanceBatch([sword]), gun: new InstanceBatch([gun]) };

    // Bases are 5 cm tall: not worth a place in the shadow map.
    for (const m of [...body.casters, sword, gun]) hooks.addCaster(m, true);
    for (const m of [base, selected, ...rims]) m.receiveShadows = true;
  }

  get notice(): string | null {
    return this.body.notice;
  }

  create(appearance: FighterAppearance, pickId: number, pose: FighterPose): FighterVisual {
    const phase = (pickId * 0.618034) % 1;
    const animator = this.body.createAnimator(pose, phase);
    const f = new CrowdFighter(appearance, pickId, animator, (x) => this.fighters.delete(x));
    this.fighters.add(f);
    return f;
  }

  update(dt: number): void {
    this.time += dt;
    Frustum.GetPlanesToRef(this.camera.getTransformationMatrix(), this.frustum);
    const pulse = 1 + Math.sin(this.time * SELECTED_PULSE_SPEED) * SELECTED_PULSE_SIZE;

    this.body.beginFrame();
    this.bases.begin();
    for (const r of this.rims) r.begin();
    this.selectedRims.begin();
    this.weapons.sword.begin();
    this.weapons.gun.begin();

    for (const f of this.fighters) {
      f.animator.advance(dt);
      if (!this.isVisible(f)) continue;

      Quaternion.RotationYawPitchRollToRef(f.yaw, 0, 0, this.rotation);
      this.position.set(f.x, BASE_HEIGHT, f.z);
      this.scale.set(1, 1, 1);
      Matrix.ComposeToRef(this.scale, this.rotation, this.position, this.placement);
      this.body.addBody(f.appearance.team, this.placement, f.animator);
      this.body.gripMatrix(this.placement, f.animator, this.world);
      this.weapons[f.appearance.weapon].add(this.world);

      Matrix.TranslationToRef(f.x, BASE_HEIGHT / 2, f.z, this.world);
      this.bases.add(this.world);
      if (f.selected) {
        Matrix.ScalingToRef(pulse, 1, pulse, this.world);
        this.world.setTranslationFromFloats(f.x, BASE_HEIGHT, f.z);
        this.selectedRims.add(this.world);
      } else {
        Matrix.TranslationToRef(f.x, BASE_HEIGHT, f.z, this.world);
        this.rims[f.appearance.team].add(this.world);
      }
    }

    this.body.endFrame();
    this.bases.end();
    for (const r of this.rims) r.end();
    this.selectedRims.end();
    this.weapons.sword.end();
    this.weapons.gun.end();
  }

  pick(screenX: number, screenY: number): number | null {
    const ray = this.scene.createPickingRay(screenX, screenY, null, this.camera);
    let best: number | null = null;
    let bestDist = Infinity;
    for (const f of this.fighters) {
      const d = rayHitsCylinder(ray.origin, ray.direction, f.x, f.z);
      if (d !== null && d < bestDist) {
        bestDist = d;
        best = f.pickId;
      }
    }
    return best;
  }

  private isVisible(f: CrowdFighter<A>): boolean {
    this.centre.set(f.x, FIGHTER_MID_HEIGHT, f.z);
    const r = FIGHTER_RADIUS + SHADOW_MARGIN;
    for (const plane of this.frustum) if (plane.dotCoordinate(this.centre) <= -r) return false;
    return true;
  }
}
