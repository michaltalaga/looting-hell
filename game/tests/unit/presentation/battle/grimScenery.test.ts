import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isGrim } from "../../../../admin/lootingHell/terrain/grimShapes.ts";
import { grimScenery, isGrimId } from "../../../../src/presentation/battle/grimScenery";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { GAME } from "../../support/publicFiles";

const PROPS = join(GAME, "src/themes/lootingHell/content/props");
const MODELS = join(GAME, "public/models/props");
/** The most a grim prop may weigh, so that a place built of them still opens fast on a phone. */
const MOST_BYTES = 2_500_000;
/** How much bigger or smaller than its plain one a grim prop may be, in metres: a handle that sticks out, a candle on a table, a bell over a cart. */
const SPARE = { width: 0.25, depth: 0.25, height: 0.5 } as const;

interface Prop {
  readonly id: string;
  readonly shape: string;
  readonly grimInPixels?: boolean;
  readonly size: { readonly width: number; readonly depth: number; readonly height: number };
}

const props = readdirSync(PROPS).map((file) => JSON.parse(readFileSync(join(PROPS, file), "utf8")) as Prop);
const grimProps = props.filter(({ shape }) => isGrim(shape));

describe("the grim scenery", () => {
  const made = new Set(["props/fence", "props/grim-fence", "props/bench", "parts/pike", "parts/grim-pike"]);
  const modelUrl: ModelUrl = (collection, id) => (made.has(`${collection}/${id}`) ? `/${collection}/${id}.glb` : null);

  it("stands a prop's grim model in for its plain one, and leaves everything else as it was", () => {
    const grim = grimScenery(modelUrl);
    expect(grim("props", "fence")).toBe("/props/grim-fence.glb");
    expect(grim("props", "bench")).toBe("/props/bench.glb");
    expect(grim("props", "nowhere")).toBeNull();
    expect(grim("parts", "pike")).toBe("/parts/pike.glb");
  });

  it("leaves those as they were that a look has a model of its own for", () => {
    const grim = grimScenery((collection, id) => `/${collection}/${id}.glb`, (id) => id === "fence");
    expect(["fence", "gallows"].map((id) => grim("props", id))).toEqual(["/props/grim-fence.glb", "/props/gallows.glb"]);
  });

  it("is there for every prop that pixel art is to draw grim", () => {
    for (const { id } of props.filter(({ grimInPixels }) => grimInPixels)) expect(grimProps.some((prop) => prop.id === `grim-${id}`), id).toBe(true);
  });

  it("is of the plain props' own kinds, each about the size of the one it stands in for, so nothing on the board has to move", () => {
    const twins = grimProps.filter(({ id }) => isGrimId(id));
    expect(twins.length).toBeGreaterThan(0);
    for (const { id, size } of twins) {
      const plain = props.find((prop) => `grim-${prop.id}` === id)?.size;
      for (const side of ["width", "depth", "height"] as const) expect(Math.abs(size[side] - (plain?.[side] ?? Infinity)), `${id}'s ${side}`).toBeLessThanOrEqual(SPARE[side]);
    }
  });

  it("is all made, and light enough to open fast", () => {
    for (const { id } of grimProps) expect(statSync(join(MODELS, `${id}.glb`)).size, id).toBeLessThan(MOST_BYTES);
  });
});
