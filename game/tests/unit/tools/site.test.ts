import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, createServer } from "vite";
import { beforeEach, describe, expect, it } from "vitest";
import { carryingShaders } from "../../../tools/site/engineShaders.ts";
import { headStart } from "../../../tools/site/headStart.ts";
import { keptAddress, keptFiles } from "../../../tools/site/keptFiles.ts";
import { listsAnew } from "../../../tools/site/listsAnew.ts";
import { scriptEdition } from "../../../tools/site/scriptEdition.ts";
import { threadBeside } from "../../../tools/site/threadBeside.ts";
import { scratchFolder } from "../support/scratchFolder.ts";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("the address of a file kept for good", () => {
  it("changes with the file's content, and only with it", () => {
    const address = keptAddress("models/camp/gate.glb", bytes("gate"), "assets");
    expect(address).toMatch(/^assets\/models\/camp\/gate-[0-9a-f]+\.glb$/);
    expect(keptAddress("models/camp/gate.glb", bytes("gate"), "assets")).toBe(address);
    expect(keptAddress("models/camp/gate.glb", bytes("a new gate"), "assets")).not.toBe(address);
  });
});

describe("the 3D engine's shaders", () => {
  it("come with it, those for WebGPU left out", () => {
    const code = `load(() => [import("../../Shaders/pbr.vertex.js"), import("../../Shaders/pbr.fragment.js")], () => [import("../../ShadersWGSL/pbr.vertex.js")]); import("./late.js");`;
    const carrying = carryingShaders(code);
    expect(carrying).toContain(`import "../../Shaders/pbr.vertex.js";`);
    expect(carrying).toContain(`import "../../Shaders/pbr.fragment.js";`);
    expect(carrying).not.toContain("ShadersWGSL");
    // Anything else it loads late, it still does.
    expect(carrying).toContain(`import("./late.js")`);
  });
});

describe("a built site", () => {
  let root: string;
  const write = (path: string, text: string) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const built = (path: string) => readFileSync(join(root, "dist", path), "utf8");
  const site = (scripts: readonly string[]) =>
    build({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [keptFiles("models"), threadBeside("thread.ts"), headStart({ pages: ["index.html"], scripts }), scriptEdition({ pages: ["index.html"], script: "next", name: "next-edition" })],
      build: { rolldownOptions: { input: { index: join(root, "index.html"), next: join(root, "next.html") } } },
    });

  beforeEach(() => {
    root = scratchFolder();
    write("public/models/camp/gate.glb", "gate");
    write("index.html", `<!doctype html><html><head></head><body><script type="module" src="/first.ts"></script></body></html>`);
    write("next.html", `<!doctype html><html><head></head><body><script type="module" src="/next.ts"></script></body></html>`);
    write("first.ts", `document.title = "first";`);
    write("thread.ts", `postMessage("a thread");`);
    write("next.ts", `import KEPT from "virtual:kept-files"; document.title = JSON.stringify(KEPT);`);
  });

  it("serves each model under its kept address alone, and tells the game's code where", async () => {
    await site([]);
    const [gate] = readdirSync(join(root, "dist", "assets", "models", "camp"));
    expect(built(`assets/models/camp/${gate}`)).toBe("gate");
    expect(readdirSync(join(root, "dist", "models"), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())).toEqual([]);
    const script = readdirSync(join(root, "dist", "assets")).find((file) => file.startsWith("next-"));
    expect(built(`assets/${script}`)).toContain(`assets/models/camp/${gate}`);
  });

  it("starts a thread that shares its files with the page, in place of a copy of them", async () => {
    write("shared.ts", `export const share = (word: string) => word + "what both use".repeat(${"99"});`);
    write("thread.ts", `import { share } from "./shared"; postMessage(share("a thread"));`);
    write("next.ts", `import THREAD from "virtual:recording-thread"; import { share } from "./shared"; new Worker(THREAD, { type: "module", name: share("page") });`);
    await site([]);
    const scripts = readdirSync(join(root, "dist", "assets")).filter((file) => file.endsWith(".js"));
    const having = (text: string) => scripts.filter((file) => built(`assets/${file}`).includes(text));
    const [thread] = having("a thread");
    expect(having("what both use")).toHaveLength(1);
    expect(having("what both use")).not.toEqual([thread]);
    expect(having(`/assets/${thread}`)).toEqual([expect.stringMatching(/^next-/)]);
  });

  it("has a page on the way to another fetch the other's scripts, and no other page", async () => {
    await site(["next"]);
    expect(built("index.html")).toMatch(/<link rel="prefetch"[^>]*href="\/assets\/next-[^"]+\.js"/);
    expect(built("next.html")).not.toContain("prefetch");
    await expect(site(["nowhere"])).rejects.toThrow();
  });

  it("tells a page which version of another script it has, which changes with that script and what it imports, and with nothing else", async () => {
    const edition = async () => {
      await site([]);
      return /<meta name="next-edition" content="([^"]+)">/.exec(built("index.html"))?.[1];
    };
    const imported = (text: string) => write("shared.ts", `export const SHARED = ${JSON.stringify(text)};`);
    write("next.ts", `import { SHARED } from "./shared"; document.title = SHARED;`);
    imported("one");
    const first = await edition();
    expect(first).toBeDefined();
    expect(built("next.html")).not.toContain("next-edition");
    write("first.ts", `document.title = "another first";`);
    expect(await edition()).toBe(first);
    imported("two");
    expect(await edition()).not.toBe(first);
  });
});

describe("a site served while it is worked on, its open pages never updated", () => {
  it("lists the pictures there are by then to a page opened again", async () => {
    const root = scratchFolder();
    const [oldPicture, newPicture] = [join(root, "src", "pictures", "old.txt"), join(root, "src", "pictures", "new.txt")];
    mkdirSync(join(root, "src", "pictures"), { recursive: true });
    writeFileSync(join(root, "src", "list.ts"), `export const LIST = import.meta.glob("./pictures/*.txt");`);
    writeFileSync(oldPicture, "");
    // The test itself says what changed: a real watcher may be ready before anyone can listen for it, and then nothing tells when it is.
    const server = await createServer({ root, configFile: false, logLevel: "silent", server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, plugins: [listsAnew("src")] });
    const listed = async () => (await server.transformRequest("/src/list.ts"))?.code ?? "";
    try {
      expect(await listed()).toContain("old.txt");
      writeFileSync(newPicture, "");
      server.watcher.emit("add", newPicture);
      expect(await listed()).toContain("new.txt");
      rmSync(oldPicture);
      server.watcher.emit("unlink", oldPicture);
      expect(await listed()).not.toContain("old.txt");
    } finally {
      await server.close();
    }
  });
});
