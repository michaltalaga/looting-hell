import { extname } from "node:path";
import { CLOUDFLARE_API_BASE, type CloudflareApi, CloudflareApiError, type CloudflareApiReason, type Fetch } from "../cloudflare/cloudflareApi.ts";
import { bucketAddress, filesAfter, type R2Bucket } from "../r2/r2Bucket.ts";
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

/** A FileStore in an R2 bucket. */
export function createR2FileStore(api: CloudflareApi, fetch: Fetch, token: string, bucket: R2Bucket): FileStore {
  return {
    paths: async () => new Set(await filesAfter(api, bucket)),
    async put(path, content) {
      const address = `${bucketAddress(bucket)}/objects/${path.split("/").map(encodeURIComponent).join("/")}`;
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
