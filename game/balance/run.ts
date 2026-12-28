// Starts the simulator (`npm run balance`). The game's own code is written for a bundler, which Node can't run as it is, so it is put into one file first.
// Usage: npm run balance -- --help

import { spawn } from "node:child_process";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { oneFile } from "../tools/oneFile/oneFile.ts";
import { nameOf } from "./memory/nameOf.ts";

/** The program is named for its code, the game's content in it too, and the battles it remembers lie beside it. So with any other code or content nothing is remembered, and what is left of the last one goes. */
const all = join(import.meta.dirname, "..", "node_modules", ".balance");
const code = await oneFile(join(import.meta.dirname, "program.ts"), "node");
const version = await nameOf(code);
const folder = join(all, version);
const file = join(folder, "program.js");

await mkdir(folder, { recursive: true });
for (const old of await readdir(all)) if (old !== version) await rm(join(all, old), { recursive: true, force: true });
await writeFile(file, code);
// Until Node 25 its database was marked as an experiment.
const program = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", file, ...process.argv.slice(2)], { stdio: "inherit" });
program.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
