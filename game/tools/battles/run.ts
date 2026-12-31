// Says how the battles that players fought went (`npm run battles`), from the logs that the game writes of them.
// Usage: npm run battles -- --help

import { join } from "node:path";
import { startOneFile } from "../oneFile/startOneFile.ts";

// Cloudflare's API is asked through the proxy where there is one, as in a cloud session.
await startOneFile({ program: join(import.meta.dirname, "program.ts"), folder: ".battles", settings: { NODE_USE_ENV_PROXY: "1" } });
