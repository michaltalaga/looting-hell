// Opens one of the buckets that wrangler.jsonc binds to the Worker through Cloudflare's API, for whatever runs beside it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "jsonc-parser";
import { type CloudflareApi, createFetchCloudflareApi, type Fetch } from "../cloudflare/cloudflareApi.ts";
import { patiently } from "./patiently.ts";
import type { R2Bucket } from "./r2Bucket.ts";

/** The part of wrangler.jsonc that is needed beside the Worker. */
export interface WranglerConfig {
  readonly account_id: string;
  readonly assets: { readonly directory: string };
  readonly r2_buckets: readonly { readonly binding: string; readonly bucket_name: string }[];
}

export interface OpenBucket {
  readonly bucket: R2Bucket;
  readonly api: CloudflareApi;
  /** What the API itself has no words for, such as a file's content, is asked for with these. */
  readonly send: Fetch;
  readonly token: string;
  readonly config: WranglerConfig;
}

/** The bucket that the app in this folder binds by this name, reached with the token in the environment. */
export function openBucket(app: string, binding: string): OpenBucket {
  const token = process.env["CLOUDFLARE_API_TOKEN"];
  if (!token) throw new Error("Set CLOUDFLARE_API_TOKEN (any value where a proxy adds the real token).");
  const config = parse(readFileSync(join(app, "wrangler.jsonc"), "utf8"), [], { allowTrailingComma: true }) as WranglerConfig;
  const name = config.r2_buckets.find((bucket) => bucket.binding === binding)?.bucket_name;
  if (name === undefined) throw new Error(`wrangler.jsonc binds no bucket as ${binding}.`);
  const send = patiently((url, init) => fetch(url, init));
  return { bucket: { accountId: config.account_id, name }, api: createFetchCloudflareApi(send, token), send, token, config };
}
