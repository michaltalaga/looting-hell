import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { oneFile } from "./oneFile.ts";

const PACKAGES = join(import.meta.dirname, "..", "..", "node_modules");

/** How a program is started. */
export interface Started {
  /** Its file. */
  readonly program: string;
  /** The folder it is put into, among the packages. */
  readonly folder: string;
  /** What is set in its environment besides what this process has. */
  readonly settings?: Readonly<Record<string, string>>;
}

/**
 * Runs a program of the project with the words this process was started with. The game's own code is written for a
 * bundler, which Node can't run as it is, so it is put into one file first. That lies in a folder named for the code, the
 * game's content in it too, and so does whatever the program remembers beside it: with any other code or content nothing
 * is remembered, and what is left of the last one goes.
 */
export async function startOneFile({ program, folder, settings = {} }: Started): Promise<void> {
  const all = join(PACKAGES, folder);
  const code = await oneFile(program, "node");
  const version = createHash("sha256").update(code).digest("hex");
  const file = join(all, version, "program.js");
  await mkdir(join(all, version), { recursive: true });
  for (const old of await readdir(all)) if (old !== version) await rm(join(all, old), { recursive: true, force: true });
  await writeFile(file, code);
  // Until Node 25 its database was marked as an experiment, and so is its way through a proxy.
  const running = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "--disable-warning=UNDICI-EHPA", file, ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, ...settings } });
  running.on("exit", (code) => {
    process.exitCode = code ?? 1;
  });
}
