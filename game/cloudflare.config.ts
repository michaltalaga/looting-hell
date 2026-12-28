import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "jsonc-parser";

/** What of wrangler.jsonc the Worker runs by. */
interface WranglerConfig {
  readonly name: string;
  readonly main: string;
  readonly compatibility_date: string;
  readonly compatibility_flags: readonly string[];
  readonly assets: { readonly binding: string; readonly run_worker_first: readonly string[] };
  readonly r2_buckets: readonly { readonly binding: string; readonly bucket_name: string }[];
  readonly durable_objects: { readonly bindings: readonly { readonly name: string; readonly class_name: string }[] };
  readonly migrations: readonly { readonly new_sqlite_classes: readonly string[] }[];
}

/** What of it matters only once deployed. */
const ONLY_DEPLOYED: readonly string[] = ["$schema", "account_id", "send_metrics", "workers_dev", "preview_urls", "routes"];

/**
 * The Worker's settings for `npm start` alone, as Cloudflare's Vite plugin has read no wrangler.jsonc since its version 2.
 * They are taken from there, where they are kept: `wrangler deploy` and `wrangler dev` read that file and never this one.
 * A setting that isn't handed on here is refused, or the game would silently run without it on one's own computer.
 */
export function workerSettings(wrangler: WranglerConfig) {
  const { name, main, compatibility_date, compatibility_flags, assets, r2_buckets, durable_objects, migrations, ...others } = wrangler;
  const unknown = Object.keys(others).filter((setting) => !ONLY_DEPLOYED.includes(setting));
  if (unknown.length > 0) throw new Error(`cloudflare.config.ts doesn't hand on ${unknown.join(", ")} of wrangler.jsonc.`);
  return {
    name,
    entrypoint: fileURLToPath(new URL(main, import.meta.url)),
    compatibilityDate: compatibility_date,
    compatibilityFlags: [...compatibility_flags],
    assets: { runWorkerFirst: [...assets.run_worker_first] },
    env: Object.fromEntries<Record<string, string>>([
      [assets.binding, { type: "assets" }],
      ...r2_buckets.map(({ binding, bucket_name }) => [binding, { type: "r2", name: bucket_name }] as const),
      ...durable_objects.bindings.map((bound) => [bound.name, { type: "durable-object", worker: name, exportName: bound.class_name }] as const),
    ]),
    exports: Object.fromEntries(migrations.flatMap(({ new_sqlite_classes }) => new_sqlite_classes.map((kept) => [kept, { type: "durable-object", storage: "sqlite" }]))),
  };
}

export default { worker: workerSettings(parse(readFileSync(new URL("wrangler.jsonc", import.meta.url), "utf8"), [], { allowTrailingComma: true }) as WranglerConfig) };
