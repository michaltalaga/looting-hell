import { Color3, Color4, DirectionalLight, Engine, FreeCamera, Matrix, MeshBuilder, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { LiquidKind } from "../../../src/domain/model/battlefield";
import type { CellLattice } from "../../../src/presentation/battle/babylon/cellLattice";
import type { LiquidBody } from "../../../src/presentation/battle/babylon/liquid/liquidBody";
import { WET_BANK } from "../../../src/presentation/battle/babylon/liquid/liquidBody";
import { LIQUID_LOOKS } from "../../../src/presentation/battle/babylon/liquid/liquidLooks";
import { LiquidMaterials } from "../../../src/presentation/battle/babylon/liquid/liquidMaterials";
import { LiquidSheet } from "../../../src/presentation/battle/babylon/liquid/liquidSheet";
import { LiquidView } from "../../../src/presentation/battle/babylon/liquid/liquidView";
import { LOWEST_PITCH } from "../../../src/presentation/battle/boardSight";

/** Runs in the browser: a pool of each liquid on pale ground, drawn by the game's own shader and looked at as low as a battle lets the player, for `liquid.spec.ts`. */

const SIZE = 256;
const POOL_RADIUS = 1.5;
const VIEWER_AWAY = 8;
/** The sides of the square of ground the pool lies on, and of the cells it is laid in, in metres. */
const GROUND_SIDE = 6;
const CELL_SIDE = 0.5;
/** The ground shines by itself, so that light changes nothing but the liquid on it. */
const GROUND_SHADE = 0.6;
/** The bank past every ripple of the ragged shore, as shares of how far it is wet; and how many spots round the pool are looked at. */
const BANK_AT = [0.65, 0.8];
const SPOTS_ROUND = 24;
const MOON = { towardsViewer: new Vector3(0, -0.42, -0.9), strength: 2 };

/** How light the ground is, from 0 to 255: bare, and at each spot of a pool's wet bank by night and with the moon in the viewer's face. */
export interface BankShades {
  readonly kind: string;
  readonly bare: number;
  readonly dark: readonly number[];
  readonly moonlit: readonly number[];
}

export async function bankShades(): Promise<readonly BankShades[]> {
  const canvas = document.body.appendChild(document.createElement("canvas"));
  [canvas.width, canvas.height] = [SIZE, SIZE];
  const engine = new Engine(canvas, false, { preserveDrawingBuffer: true });
  const shades: BankShades[] = [];
  for (const kind of Object.keys(LIQUID_LOOKS) as LiquidKind[]) shades.push(await shadesOf(engine, kind));
  engine.dispose();
  return shades;
}

async function shadesOf(engine: Engine, kind: LiquidKind): Promise<BankShades> {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0, 0, 0, 1);
  const camera = new FreeCamera("viewer", new Vector3(0, Math.sin(LOWEST_PITCH), -Math.cos(LOWEST_PITCH)).scale(VIEWER_AWAY), scene);
  camera.setTarget(Vector3.Zero());
  const ground = MeshBuilder.CreateGround("ground", { width: GROUND_SIDE, height: GROUND_SIDE }, scene);
  const pale = new StandardMaterial("pale", scene);
  pale.disableLighting = true;
  pale.emissiveColor = new Color3(GROUND_SHADE, GROUND_SHADE, GROUND_SHADE);
  ground.material = pale;
  const moon = new DirectionalLight("moon", MOON.towardsViewer.normalizeToNew(), scene);
  moon.intensity = MOON.strength;
  const materials = new LiquidMaterials(scene);
  const view = new LiquidView(scene, (wanted) => materials.of(wanted));

  const around = Array.from({ length: SPOTS_ROUND }, (_, spot) => spot / SPOTS_ROUND * 2 * Math.PI);
  const spots = BANK_AT.flatMap((share) => around.map((angle) => new Vector3(Math.cos(angle), 0, Math.sin(angle)).scale(POOL_RADIUS + share * WET_BANK)));
  const shadesNow = async (): Promise<number[]> => {
    await scene.whenReadyAsync();
    scene.render();
    const points = (await engine.readPixels(0, 0, SIZE, SIZE)) as Uint8Array;
    return spots.map((spot) => {
      const { x, y } = Vector3.Project(spot, Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(SIZE, SIZE));
      const at = (Math.floor(SIZE - y) * SIZE + Math.floor(x)) * 4;
      return (points[at]! + points[at + 1]! + points[at + 2]!) / 3;
    });
  };

  const bare = (await shadesNow())[0]!;
  const sheet = new LiquidSheet();
  sheet.lay(poolAtMiddle(kind), squares());
  view.show(new Map([[kind, sheet]]));
  const moonlit = await shadesNow();
  // Not switched off: the material is made for a board that has a light.
  moon.intensity = 0;
  const dark = await shadesNow();
  scene.dispose();
  return { kind, bare, dark, moonlit };
}

function poolAtMiddle(kind: LiquidKind): LiquidBody {
  return { kind, height: 0.012, boils: false, lieAt: ({ x, z }) => ({ shore: POOL_RADIUS - Math.hypot(x, z), bed: 0.45, flow: { x: 0, z: 0 } }) };
}

/** The ground in square cells. */
function squares(): CellLattice {
  const half = CELL_SIDE / 2;
  const along = Array.from({ length: GROUND_SIDE / CELL_SIDE }, (_, cell) => (cell + 0.5) * CELL_SIDE - GROUND_SIDE / 2);
  return {
    cells: along.flatMap((x) => along.map((z) => ({ at: { x, z }, past: 0, open: 0 }))),
    corners: [{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }],
    rim: [],
  };
}
