// Says what each dressed figure of the content is put together from, as JSON on standard output, for the pipeline
// (`pipeline/dressed/`): the wardrobe's own reading of a figure, so the scripts know no slots and no pieces.
// Usage: node tools/figures/outfits.ts

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { idOf, textOf } from "../../admin/editor/json.ts";
import type { JsonObject } from "../../admin/editor/json.ts";
import { partFits } from "../../admin/lootingHell/looks/look.ts";
import { dressedFigure } from "../../admin/lootingHell/wardrobe/figure.ts";
import { partHandlings } from "../../admin/lootingHell/wardrobe/handling.ts";
import type { Figure } from "../../admin/stage/figure.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PUBLIC = join(GAME, "public");
const CONTENT = join(GAME, "src/themes/lootingHell/content");

/** A dressed figure by its id and name, its models named by their addresses in the game. */
export interface Outfit extends Figure {
  readonly id: string;
  readonly name: string;
}

function recordsOf(collection: string): JsonObject[] {
  const folder = join(CONTENT, collection);
  return readdirSync(folder).filter((file) => file.endsWith(".json")).sort().map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as JsonObject);
}

export function outfits(): Outfit[] {
  const parts = new Map([["parts", recordsOf("parts")]]);
  const modelUrl = (collection: string, id: string) => {
    const url = `/models/${collection}/${id}.glb`;
    return existsSync(join(PUBLIC, url)) ? url : null;
  };
  return recordsOf("figures").map((record) => ({ id: idOf(record), name: textOf(record["name"]), ...dressedFigure(record, modelUrl, partFits(parts), partHandlings(parts)) }));
}

if (import.meta.main) console.log(JSON.stringify(outfits(), null, 2));
