import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** What a picture depends on: the models it shows, how they are posed, and the way of taking pictures. */
export interface Ingredients {
  /** The models' addresses on the site. */
  readonly models: readonly string[];
  readonly posed: string;
  readonly recipe: number;
}

/** What each picture was made from, by its name: a fingerprint, kept beside the pictures. */
export type MadeFrom = Readonly<Record<string, string>>;

/** Letters of a fingerprint kept: enough that no two are alike by chance. */
const FINGERPRINT_LENGTH = 16;

/** The fingerprint of what a picture is made from now, the models read from the site's `publicFolder`. */
export function fingerprint({ models, posed, recipe }: Ingredients, publicFolder: string): string {
  const hash = createHash("sha256").update(JSON.stringify([recipe, posed, models]));
  for (const model of models) hash.update(readFileSync(join(publicFolder, model)));
  return hash.digest("hex").slice(0, FINGERPRINT_LENGTH);
}
