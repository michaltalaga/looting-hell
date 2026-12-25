// Composition root of keeping every version's files. `npm run deploy` runs it once the site is built and before wrangler
// makes the new version live, so a deploy whose files can't be kept fails, and the version before stays.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "jsonc-parser";
import { createFetchCloudflareApi } from "../cloudflare/cloudflareApi.ts";
import { keepFiles, type SiteFile } from "./keepFiles.ts";
import { createR2FileStore, ensureBucket } from "./r2FileStore.ts";

const APP = fileURLToPath(new URL("../../", import.meta.url));
/** The folder of the built site whose files' names change with their content. */
const LASTING_FILES = "assets";
const BINDING = "KEPT_FILES";

/** The part of wrangler.jsonc this needs. */
interface WranglerConfig {
  readonly account_id: string;
  readonly assets: { readonly directory: string };
  readonly r2_buckets: readonly { readonly binding: string; readonly bucket_name: string }[];
}

const token = process.env["CLOUDFLARE_API_TOKEN"];
if (!token) {
  console.error("Set CLOUDFLARE_API_TOKEN (any value where a proxy adds the real token).");
  process.exit(1);
}

const config = parse(readFileSync(join(APP, "wrangler.jsonc"), "utf8"), [], { allowTrailingComma: true }) as WranglerConfig;
const name = config.r2_buckets.find((bucket) => bucket.binding === BINDING)?.bucket_name;
if (name === undefined) throw new Error(`wrangler.jsonc binds no bucket as ${BINDING}.`);
const bucket = { accountId: config.account_id, name };
const send = (url: string, init: RequestInit) => fetch(url, init);
const api = createFetchCloudflareApi(send, token);
await ensureBucket(api, bucket);
const added = await keepFiles(filesIn(join(APP, config.assets.directory), LASTING_FILES), createR2FileStore(api, send, token, bucket));
console.log(`${added} new files kept in ${name}.`);

/** Every file under this folder of the built site. */
function filesIn(site: string, folder: string): readonly SiteFile[] {
  return readdirSync(join(site, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({ path: relative(site, file).split(sep).join("/"), read: () => new Uint8Array(readFileSync(file)) }));
}
