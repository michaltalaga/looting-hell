import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { oneFile } from "../../../tools/oneFile/oneFile.ts";
import { scratchFolder } from "../support/scratchFolder.ts";

const GAME = join(import.meta.dirname, "../../..");
/** Runs a program that is one file, and gives what it exports. */
const run = (code: string) => import(`data:text/javascript,${encodeURIComponent(code)}`) as Promise<Record<string, unknown>>;

describe("a program as one file", () => {
  it("holds all the program imports, as the files are when it is asked for", async () => {
    const folder = scratchFolder();
    const program = join(folder, "program.ts");
    await writeFile(program, `import { prize } from "./prize.ts"; import wages from "./wages.json"; export const left: number = prize - wages.brute;`);
    await writeFile(join(folder, "prize.ts"), "export const prize = 100;");
    await writeFile(join(folder, "wages.json"), `{ "brute": 30 }`);
    expect(await run(await oneFile(program, "browser"))).toMatchObject({ left: 70 });
    await writeFile(join(folder, "wages.json"), `{ "brute": 45 }`);
    expect(await run(await oneFile(program, "browser"))).toMatchObject({ left: 55 });
  });

  it("leaves nothing to load for what plays campaigns on the balance page's threads", async () => {
    expect(await oneFile(join(GAME, "admin/balanceWorker.ts"), "browser")).not.toMatch(/^\s*import\b|\bimport\(/m);
  });

  it("fails for a program that isn't there", async () => {
    await expect(oneFile(join(scratchFolder(), "nowhere.ts"), "node")).rejects.toThrow();
  });
});
