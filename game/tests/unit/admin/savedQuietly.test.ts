import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "vite";
import { savedQuietly } from "../../../admin/editor/server/savedQuietly.ts";
import { scratchFolder } from "../support/scratchFolder.ts";

describe("a file the editor saves", () => {
  let folder: string;
  let server: Awaited<ReturnType<typeof createServer>>;
  const write = (file: string, price: number) => writeFileSync(join(folder, file), JSON.stringify({ price }));
  /** What a page opened now would be given of a file. */
  const given = async (file: string) => (await server.transformRequest(`/${file}`))?.code;
  const told = vi.fn();

  beforeEach(async () => {
    folder = realpathSync(scratchFolder());
    mkdirSync(join(folder, "content"));
    write("content/prices.json", 60);
    write("other.json", 1);
    server = await createServer({ root: folder, configFile: false, logLevel: "silent", server: { port: 0 }, plugins: [savedQuietly((file) => file.includes("/content/"))] });
    await Promise.all([new Promise((resolve) => server.watcher.once("ready", resolve)), server.listen()]);
    told.mockReset();
    vi.spyOn(server.environments.client.hot, "send").mockImplementation(told);
  });
  afterEach(() => server.close());

  it("is given anew to a page opened after that, and reloads none that is open, as any other file does", async () => {
    expect(await given("content/prices.json")).toContain("60");
    await given("other.json");
    write("content/prices.json", 85);
    await expect.poll(() => given("content/prices.json")).toContain("85");
    expect(told).not.toHaveBeenCalled();
    write("other.json", 2);
    await expect.poll(() => told.mock.calls.length).toBeGreaterThan(0);
  });
});
