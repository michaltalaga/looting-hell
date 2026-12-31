import type { CloudflareApi } from "../cloudflare/cloudflareApi.ts";

/** The most files the API lists at a time. */
const LIST_LIMIT = 1000;
const SECONDS_A_DAY = 24 * 60 * 60;
/** What Cloudflare does by itself in every bucket: it drops uploads that were begun and never finished. Rules are all set together, so ours are set with it. */
const DROP_UNFINISHED_UPLOADS = { id: "Default Multipart Abort Rule", enabled: true, conditions: {}, abortMultipartUploadsTransition: { condition: { type: "Age", maxAge: 7 * SECONDS_A_DAY } } };

export interface R2Bucket {
  readonly accountId: string;
  readonly name: string;
}

/** Where the API has a bucket. */
export const bucketAddress = ({ accountId, name }: R2Bucket): string => `/accounts/${accountId}/r2/buckets/${name}`;

/** Makes the bucket unless the account has it. */
export async function ensureBucket(api: CloudflareApi, { accountId, name }: R2Bucket): Promise<void> {
  const { buckets } = await api.json<{ buckets: readonly { name: string }[] }>("GET", `/accounts/${accountId}/r2/buckets?name_contains=${name}`);
  if (!buckets.some((bucket) => bucket.name === name)) await api.json("POST", `/accounts/${accountId}/r2/buckets`, { name });
}

/** Has every file of a bucket deleted by itself so many days after it was last written. */
export async function deleteAfter(api: CloudflareApi, bucket: R2Bucket, days: number): Promise<void> {
  const deleted = { id: `Delete after ${days} days`, enabled: true, conditions: {}, deleteObjectsTransition: { condition: { type: "Age", maxAge: days * SECONDS_A_DAY } } };
  await api.json("PUT", `${bucketAddress(bucket)}/lifecycle`, { rules: [DROP_UNFINISHED_UPLOADS, deleted] });
}

/** The names of all files in a bucket that come after this one, in order. */
export async function filesAfter(api: CloudflareApi, bucket: R2Bucket, after = ""): Promise<readonly string[]> {
  const names: string[] = [];
  for (;;) {
    const page = await api.json<readonly { key: string }[]>("GET", `${bucketAddress(bucket)}/objects?per_page=${LIST_LIMIT}&start_after=${encodeURIComponent(names.at(-1) ?? after)}`);
    if (page.length === 0) return names;
    names.push(...page.map(({ key }) => key));
  }
}
