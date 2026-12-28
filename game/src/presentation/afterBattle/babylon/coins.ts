import type { Mesh, Scene } from "@babylonjs/core";
import { Color3, CreateCylinder, PBRMaterial } from "@babylonjs/core";
import { within } from "../../../domain/shares";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";
import type { CampDress } from "../../camp/babylon/campDrawing";
import { Matrix } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import { chance, FALLS, hop, restIn } from "./chestRoom";

/** A coin, larger than life so that it is seen. */
const COIN = { across: 0.08, thick: 0.014 } as const;
/** Gold as smooth 3D shows it. */
const GOLD = { colour: new Color3(0.95, 0.6, 0.16), glow: new Color3(0.16, 0.08, 0.01), metal: 0.85, rough: 0.34 } as const;
/** So much gold falls as one coin, but never fewer of them at once than this, nor more, or nothing would be seen of a small sum, and too much of a large one. */
const WORTH = 5;
const COINS = { fewest: 5, most: 40 } as const;
/** The coins of one handful fall one after another over so long, in seconds. */
const TRICKLES = 0.4;
/** Coins on their way to the chest fly up this much for each metre they have to go, in metres. */
const ARCH = 0.3;

/** Gold that goes into the chest: how much, since when, and where from, which is asked for until it falls. */
export interface Pour {
  readonly at: number;
  readonly funds: number;
  readonly from: () => Vector3 | null;
}

interface Falling {
  readonly at: number;
  readonly from: () => Vector3 | null;
  readonly to: Vector3;
  readonly seed: number;
}

/** The band's gold, coin by coin, on its way into the chest and heaped up there. */
export class Coins {
  private readonly batch: InstanceBatch;
  private falling: readonly Falling[] = [];
  private readonly letGoFrom = new Map<Falling, Vector3>();

  constructor(scene: Scene, dress: Pick<CampDress, "fighters">) {
    this.batch = new InstanceBatch(coin(scene, dress), { colours: false, settings: false });
    this.batch.begin();
    this.batch.finish();
  }

  get mesh(): Mesh {
    return this.batch.mesh;
  }

  /** All that goes into the chest, in place of whatever did before; `chest`: the middle of its foot. */
  pour(pours: readonly Pour[], chest: Vector3): void {
    this.letGoFrom.clear();
    let fallen = 0;
    this.falling = pours.toSorted((one, other) => one.at - other.at).flatMap(({ at, funds, from }) => {
      const many = funds > 0 ? Math.round(Math.max(COINS.fewest, Math.min(COINS.most, funds / WORTH))) : 0;
      return Array.from({ length: many }, (_, one) => {
        const seed = fallen++;
        return { at: at + (one / many) * TRICKLES, from, to: chest.add(restIn(seed, { x: 2 * chance(seed) - 1, z: 2 * chance(seed + 0.5) - 1 })), seed };
      });
    });
  }

  update(now: number): void {
    this.batch.begin();
    for (const each of this.falling) if (now >= each.at) this.show(each, now - each.at);
    this.batch.finish();
  }

  private show(each: Falling, gone: number): void {
    const { to, seed } = each;
    const from = this.letGoFrom.get(each) ?? each.from() ?? to;
    this.letGoFrom.set(each, from);
    const share = within(gone / FALLS);
    const { x, z } = Vector3.Lerp(from, to, share);
    const y = from.y + (to.y - from.y) * share * share + ARCH * Math.hypot(to.x - from.x, to.z - from.z) * 4 * share * (1 - share) + hop(gone - FALLS);
    const wobbles = (of: number) => (chance(seed + of) - 0.5) * 0.7;
    this.batch.add(Matrix.Compose(Vector3.One(), Quaternion.RotationYawPitchRoll(seed * 2.4, (1 - share) * 9 + wobbles(7), (1 - share) * 7 + wobbles(13)), new Vector3(x, y, z)));
  }
}

function coin(scene: Scene, { fighters }: Pick<CampDress, "fighters">): Mesh {
  const mesh = CreateCylinder("coin", { diameter: COIN.across, height: COIN.thick, tessellation: 14 }, scene);
  const gold = new PBRMaterial("coin gold", scene);
  gold.albedoColor = GOLD.colour;
  gold.emissiveColor = GOLD.glow;
  gold.metallic = GOLD.metal;
  gold.roughness = GOLD.rough;
  mesh.material = gold;
  mesh.isPickable = false;
  fighters.held(mesh);
  return mesh;
}
