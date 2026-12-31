// Composition root of keeping every version's files. `npm run deploy` runs it once the site is built and before wrangler
// makes the new version live, so a deploy whose files can't be kept fails, and the version before stays.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { openBucket } from "../r2/openBucket.ts";
import { ensureBucket } from "../r2/r2Bucket.ts";
import { keepFiles, type SiteFile } from "./keepFiles.ts";
import { createR2FileStore } from "./r2FileStore.ts";

const APP = join(import.meta.dirname, "..", "..");
/** The folder of the built site whose files' names change with their content. */
const LASTING_FILES = "assets";

const { bucket, api, send, token, config } = openBucket(APP, "KEPT_FILES");
await ensureBucket(api, bucket);
const added = await keepFiles(filesIn(join(APP, config.assets.directory), LASTING_FILES), createR2FileStore(api, send, token, bucket));
console.log(`${added} new files kept in ${bucket.name}.`);

/** Every file under this folder of the built site. */
function filesIn(site: string, folder: string): readonly SiteFile[] {
  return readdirSync(join(site, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({ path: relative(site, file).split(sep).join("/"), read: () => new Uint8Array(readFileSync(file)) }));
}
