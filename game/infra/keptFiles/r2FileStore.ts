import { extname } from "node:path";
import { CLOUDFLARE_API_BASE, type CloudflareApi, CloudflareApiError, type CloudflareApiReason, type Fetch } from "../cloudflare/cloudflareApi.ts";
import type { FileStore } from "./keepFiles.ts";

/** What each kind of file is served as. A browser runs a script and uses a style sheet only when told that it is one. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".webp": "image/webp",
};
const ANY_CONTENT = "application/octet-stream";
/** The most files the API lists at a time. */
const LIST_LIMIT = 1000;

export interface R2Bucket {
  readonly accountId: string;
  readonly name: string;
}

/** Makes the bucket unless the account has it. */
export async function ensureBucket(api: CloudflareApi, { accountId, name }: R2Bucket): Promise<void> {
  const { buckets } = await api.json<{ buckets: readonly { name: string }[] }>("GET", `/accounts/${accountId}/r2/buckets?name_contains=${name}`);
  if (!buckets.some((bucket) => bucket.name === name)) await api.json("POST", `/accounts/${accountId}/r2/buckets`, { name });
}

/** A FileStore in an R2 bucket. */
export function createR2FileStore(api: CloudflareApi, fetch: Fetch, token: string, { accountId, name }: R2Bucket): FileStore {
  const objects = `/accounts/${accountId}/r2/buckets/${name}/objects`;
  return {
    async paths() {
      const paths = new Set<string>();
      let last = "";
      for (;;) {
        const page = await api.json<readonly { key: string }[]>("GET", `${objects}?per_page=${LIST_LIMIT}&start_after=${encodeURIComponent(last)}`);
        for (const { key } of page) paths.add(key);
        const end = page.at(-1)?.key;
        if (end === undefined) return paths;
        last = end;
      }
    },
    async put(path, content) {
      const address = `${objects}/${path.split("/").map(encodeURIComponent).join("/")}`;
      const response = await fetch(`${CLOUDFLARE_API_BASE}${address}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": CONTENT_TYPES[extname(path)] ?? ANY_CONTENT },
        body: content,
      });
      if (!response.ok) throw new CloudflareApiError("PUT", address, await reasonsOf(response));
    },
  };
}

async function reasonsOf(response: Response): Promise<readonly CloudflareApiReason[]> {
  const told = await response.text();
  try {
    return (JSON.parse(told) as { errors: readonly CloudflareApiReason[] }).errors;
  } catch {
    return [{ code: response.status, message: told }];
  }
}
