import { Color3, CreateCylinder, Matrix, PBRMaterial, Quaternion, Vector3 } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import type { HeldModel } from "../../battle/babylon/heldModel";
import { heldModelOf } from "../../battle/babylon/heldModel";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { CampDress } from "../../camp/babylon/campDrawing";
import type { Dropped } from "../troupe/pockets";

/** The room in the chest, from the middle of its foot: how far to each side, how high its floor is and how high it may be filled, in metres. */
const INSIDE = { x: 0.44, z: 0.26, floor: 0.26, brim: 0.5 } as const;
/** A coin, larger than life so that it is seen; how many fall from a hand, and how much a hundred of them raise the heap, in metres. */
const COIN = { across: 0.08, thick: 0.014 } as const;
const HANDFUL = 14;
const HUNDRED_RAISE = 0.17;
/** The heap is this much higher in its middle than at its edge, in metres. */
const HEAPED = 0.07;
/** Gold as smooth 3D shows it. */
const GOLD = { colour: new Color3(0.95, 0.6, 0.16), glow: new Color3(0.16, 0.08, 0.01), metal: 0.85, rough: 0.34 } as const;
/** A relic is seen in the hand for so long before it is let go, falls for so long, and then hops for as long again; a handful's coins fall one after another over so long, in seconds. */
const TIMES = { inHand: 0.42, hops: 0.3, trickles: 0.4 } as const;
export const FALLS = 0.4;
const HOP = 0.05;

/** Whatever falls: when, from where and to where. */
interface Fall {
  readonly at: number;
  readonly by: string;
  /** What it is, or null for a coin. */
  readonly model: string | null;
  readonly to: Vector3;
  readonly seed: number;
}

/** What the band throws into its chest: seen in the hand that takes it from the pocket, falling, and heaped up in the chest. */
export class Spoils {
  private readonly coins: InstanceBatch;
  private readonly library: ModelLibrary;
  private readonly dress: Pick<CampDress, "fighters">;
  /** The middle of the chest's foot. */
  private chest = Vector3.Zero();
  private readonly models = new Map<string, { readonly held: HeldModel; readonly batches: readonly InstanceBatch[] }>();
  private falls: readonly Fall[] = [];
  private readonly letGoFrom = new Map<Fall, Vector3>();
  private waiting = 0;

  constructor(scene: Scene, library: ModelLibrary, dress: Pick<CampDress, "fighters">) {
    this.library = library;
    this.dress = dress;
    this.coins = new InstanceBatch(coin(scene, dress), { colours: false, settings: false });
    this.coins.begin();
    this.coins.finish();
  }

  get meshes(): readonly Mesh[] {
    return [this.coins, ...[...this.models.values()].flatMap(({ batches }) => batches)].map(({ mesh }) => mesh);
  }

  get loading(): boolean {
    return this.waiting > 0;
  }

  /** Has the models of these ready before anybody holds one. */
  makeReady(models: readonly string[]): void {
    for (const url of new Set(models)) {
      this.waiting += 1;
      void this.library.get(url).then((container) => {
        const held = heldModelOf(container, (mesh) => this.dress.fighters.held(mesh));
        this.models.set(url, { held, batches: held.meshes.map(({ mesh }) => new InstanceBatch(mesh, { colours: false, settings: false })) });
      }).catch((error: unknown) => console.warn(`${url} couldn't be shown`, error)).finally(() => {
        this.waiting -= 1;
      });
    }
  }

  /** What falls into the chest from now on, and from whose hand: a model, or null for a handful of coins. `chest`: the middle of its foot. */
  drop(dropped: readonly (Pick<Dropped, "at" | "by"> & { readonly model: string | null })[], chest: Vector3): void {
    this.chest = chest;
    let coins = 0;
    let relics = 0;
    this.letGoFrom.clear();
    this.falls = dropped.flatMap(({ at, by, model }, index): readonly Fall[] => {
      if (model) return [{ at, by, model, to: this.restOf(coins, relicSpot(relics++)), seed: index }];
      return Array.from({ length: HANDFUL }, (_, one) => {
        const seed = index * HANDFUL + one;
        return { at: at + (one / HANDFUL) * TIMES.trickles, by, model: null, to: this.restOf(coins++, { x: 2 * chance(seed) - 1, z: 2 * chance(seed + 0.5) - 1 }), seed };
      });
    });
  }

  /** Shows all of it as it is at a time. `handOf`: where the hand is that somebody takes things out of their pocket with. */
  update(now: number, handOf: (id: string) => Vector3 | null): void {
    const batches = [this.coins, ...[...this.models.values()].flatMap((model) => model.batches)];
    for (const batch of batches) batch.begin();
    for (const fall of this.falls) this.show(fall, now, handOf);
    for (const batch of batches) batch.finish();
  }

  private show(fall: Fall, now: number, handOf: (id: string) => Vector3 | null): void {
    const { at, by, model, to, seed } = fall;
    const gone = now - at;
    if (gone < (model ? -TIMES.inHand : 0)) return;
    // Until it is let go, it goes where the hand does.
    if (gone < 0 || !this.letGoFrom.has(fall)) this.letGoFrom.set(fall, handOf(by) ?? to);
    const from = this.letGoFrom.get(fall) ?? to;
    const share = Math.min(1, Math.max(0, gone / FALLS));
    const place = Vector3.Lerp(from, to, share);
    place.y = from.y + (to.y - from.y) * share * share + hop(gone - FALLS);
    if (model) this.showRelic(model, place, share, seed);
    else this.coins.add(Matrix.Compose(Vector3.OneReadOnly, Quaternion.RotationYawPitchRoll(seed * 2.4, (1 - share) * 9 + (chance(seed + 7) - 0.5) * 0.7, (1 - share) * 7 + (chance(seed + 13) - 0.5) * 0.7), place));
  }

  private showRelic(url: string, place: Vector3, share: number, seed: number): void {
    const model = this.models.get(url);
    if (!model) return;
    // Mirrored, as whatever hangs from a figure's bones is.
    const turned = Quaternion.RotationYawPitchRoll(0.5 + seed + (1 - share) * 1.4, (1 - share) * 0.9, 0);
    const matrix = Matrix.Scaling(1, 1, -1).multiply(Matrix.Compose(Vector3.OneReadOnly, turned, place));
    model.held.meshes.forEach(({ local, worldInverse }, index) => model.batches[index]?.add(local.multiply(matrix).multiply(worldInverse)));
  }

  /** Where something comes to rest on the heap so many coins make: `x` and `z` from -1 to 1 across the chest. */
  private restOf(coins: number, { x, z }: { readonly x: number; readonly z: number }): Vector3 {
    const high = Math.min(INSIDE.brim, INSIDE.floor + (coins / 100) * HUNDRED_RAISE + HEAPED * (1 - Math.max(Math.abs(x), Math.abs(z))) * Math.min(1, coins / 50));
    return this.chest.add(new Vector3(x * INSIDE.x, high, z * INSIDE.z));
  }
}

/** Relics lie side by side, from the middle of the chest outward. */
function relicSpot(index: number): { readonly x: number; readonly z: number } {
  const side = index % 2 === 0 ? 1 : -1;
  return { x: (side * Math.ceil(index / 2) * 0.42) % 0.9, z: index % 3 === 0 ? -0.1 : 0.25 };
}

function hop(seconds: number): number {
  const share = seconds / TIMES.hops;
  return share > 0 && share < 1 ? HOP * 4 * share * (1 - share) : 0;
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

/** A repeatable share from 0 to 1 for a seed. */
function chance(seed: number): number {
  const wild = Math.sin(seed * 127.1 + 311.7) * 43_758.5453;
  return wild - Math.floor(wild);
}
