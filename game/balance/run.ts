// Starts the simulator (`npm run balance`). The battles it remembers lie beside its code.
// Usage: npm run balance -- --help

import { join } from "node:path";
import { startOneFile } from "../tools/oneFile/startOneFile.ts";

await startOneFile({ program: join(import.meta.dirname, "program.ts"), folder: ".balance" });
