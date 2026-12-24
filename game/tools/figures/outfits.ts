// Says what each dressed figure of the content, a fighter type's or a ready one, is put together from (not a creature: its model is made), as JSON on standard output, for the pipeline
// (`pipeline/dressed/`): the wardrobe's own reading of a figure, so the scripts know no slots and no pieces.
// Usage: node tools/figures/outfits.ts

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { idOf } from "../../admin/editor/json.ts";
import type { JsonObject } from "../../admin/editor/json.ts";
import { partFits } from "../../admin/lootingHell/looks/look.ts";
import { dressedFigure } from "../../admin/lootingHell/wardrobe/figure.ts";
import { bodyOf, heldInUse } from "../../admin/lootingHell/wardrobe/bodies.ts";
import { figuresIn } from "../../admin/lootingHell/wardrobe/figures.ts";
import { partHandlings } from "../../admin/lootingHell/wardrobe/handling.ts";
import type { Figure } from "../../admin/stage/figure.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PUBLIC = join(GAME, "public");
const CONTENT = join(GAME, "src/themes/lootingHell/content");

/** A dressed figure by its id and name, its models named by their addresses in the game. */
export interface Outfit extends Figure {
  readonly id: string;
  readonly name: string;
  /** How it uses what it holds, which says what moves it has. */
  readonly handling: string;
  /** Whether its body is all bones. */
  readonly fleshless: boolean;
}

/** What `handling` says of a figure that holds nothing it fights with. */
const EMPTY_HAND = "empty-handed";

function recordsOf(collection: string): JsonObject[] {
  const folder = join(CONTENT, collection);
  return readdirSync(folder).filter((file) => file.endsWith(".json")).sort().map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as JsonObject);
}

export function outfits(): Outfit[] {
  const content = new Map(["parts", "warbands", "figures"].map((collection) => [collection, recordsOf(collection)]));
  const modelUrl = (collection: string, id: string) => {
    const url = `/models/${collection}/${id}.glb`;
    return existsSync(join(PUBLIC, url)) ? url : null;
  };
  const handlingOf = partHandlings(content);
  const byId = figuresIn(content).filter(({ figure }) => !bodyOf(figure).whole).toSorted((one, other) => idOf(one.figure).localeCompare(idOf(other.figure), "en"));
  return byId.map(({ figure, owner }) => ({ id: idOf(figure), name: owner, handling: handlingOf(heldInUse(figure))?.id ?? EMPTY_HAND, fleshless: bodyOf(figure).fleshless ?? false, ...dressedFigure(figure, modelUrl, partFits(content), handlingOf) }));
}

if (import.meta.main) console.log(JSON.stringify(outfits(), null, 2));
