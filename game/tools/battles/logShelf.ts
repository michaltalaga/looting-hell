import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CLOUDFLARE_API_BASE } from "../../infra/cloudflare/cloudflareApi.ts";
import type { OpenBucket } from "../../infra/r2/openBucket.ts";
import { bucketAddress, filesAfter } from "../../infra/r2/r2Bucket.ts";

/** What a log's file ends with, after its name; the Worker gives them (worker/battles/battleLogs.ts). */
const ENDING = ".jsonl";

/** Where the logs of battles are read from. Their names begin with when the battle did, so they are in order. */
export interface LogShelf {
  /** The names of all that come after this one. */
  namesAfter(name: string): Promise<readonly string[]>;
  read(name: string): Promise<string>;
}

const namesOf = (files: readonly string[]): readonly string[] => files.filter((file) => file.endsWith(ENDING)).map((file) => file.slice(0, -ENDING.length));

/** Those that the live game has written. */
export function logsInBucket({ bucket, api, send, token }: Pick<OpenBucket, "bucket" | "api" | "send" | "token">): LogShelf {
  return {
    namesAfter: async (name) => namesOf(await filesAfter(api, bucket, name)),
    async read(name) {
      const answer = await send(`${CLOUDFLARE_API_BASE}${bucketAddress(bucket)}/objects/${name}${ENDING}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!answer.ok) throw new Error(`The log ${name} can't be read: ${answer.status} ${await answer.text()}`);
      return answer.text();
    },
  };
}

/** Those saved in a folder. */
export function logsInFolder(folder: string): LogShelf {
  return {
    namesAfter: async (name) => namesOf((await readdir(folder)).toSorted()).filter((one) => one > name),
    read: (name) => readFile(join(folder, `${name}${ENDING}`), "utf8"),
  };
}

export async function saveIn(folder: string, name: string, log: string): Promise<void> {
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, `${name}${ENDING}`), log);
}
