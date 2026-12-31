import type { Fetch } from "../../infra/cloudflare/cloudflareApi.ts";

/** Cloudflare's API over a bucket held in memory, listing two files at a time. */
export function fakeCloudflare(buckets: string[], files: Map<string, string>, lifecycles = new Map<string, unknown>()): Fetch {
  const envelope = (result: unknown) => Response.json({ success: true, errors: [], result });
  return async (url, init) => {
    const { pathname, searchParams } = new URL(url);
    const [, path] = pathname.split("/objects/");
    if (pathname.endsWith("/r2/buckets")) {
      if (init.method === "POST") buckets.push((JSON.parse(init.body as string) as { name: string }).name);
      return envelope({ buckets: buckets.map((name) => ({ name })) });
    }
    if (pathname.endsWith("/lifecycle")) {
      lifecycles.set(pathname.split("/").at(-2) ?? "", JSON.parse(init.body as string));
      return envelope({});
    }
    if (path === undefined) return envelope([...files.keys()].sort().filter((key) => key > (searchParams.get("start_after") ?? "")).slice(0, 2).map((key) => ({ key })));
    files.set(path, (init.headers as Record<string, string>)["Content-Type"] ?? "");
    return envelope({ key: path });
  };
}
