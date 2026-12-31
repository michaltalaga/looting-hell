// Makes the bucket that the logs of all players' battles are kept in. `npm run deploy` runs it before wrangler makes the
// new version live, as wrangler binds only a bucket that is there.
import { join } from "node:path";
import { openBucket } from "../r2/openBucket.ts";
import { deleteAfter, ensureBucket } from "../r2/r2Bucket.ts";

/** How long a battle's log is kept. The privacy page says so (public/privacy.html). */
const KEPT_FOR_DAYS = 400;

const { bucket, api } = openBucket(join(import.meta.dirname, "..", ".."), "BATTLES");
await ensureBucket(api, bucket);
await deleteAfter(api, bucket, KEPT_FOR_DAYS);
console.log(`Battles are kept in ${bucket.name} for ${KEPT_FOR_DAYS} days.`);
