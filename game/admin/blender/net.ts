import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/** Downloads, behind an interface so tests serve their own files. */
export interface Net {
  /** Saves what the address holds into a file, telling how far it has got. */
  download(url: string, to: string, say: (line: string) => void): Promise<void>;
  text(url: string): Promise<string>;
}

/** How often a download says how far it has got, as a share of the whole. */
const PROGRESS_STEP = 0.05;
const MEGABYTE = 1024 * 1024;

type Fetch = (url: string) => Promise<Response>;

/** Downloads with the platform's fetch. */
export function fetchNet(fetch: Fetch): Net {
  const get = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`Couldn't download ${url}: HTTP ${response.status}`);
    return response;
  };
  return {
    async download(url, to, say) {
      const response = await get(url);
      const total = Number(response.headers.get("content-length") ?? 0);
      const name = url.slice(url.lastIndexOf("/") + 1);
      let received = 0;
      let told = 0;
      const counted = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]).on("data", (chunk: Buffer) => {
        received += chunk.length;
        if (total > 0 && received / total >= told + PROGRESS_STEP) {
          told = Math.floor((received / total) / PROGRESS_STEP) * PROGRESS_STEP;
          say(`Downloading ${name}: ${Math.round(told * 100)}% of ${Math.round(total / MEGABYTE)} MB`);
        }
      });
      await pipeline(counted, createWriteStream(to));
    },
    async text(url) {
      return (await get(url)).text();
    },
  };
}
