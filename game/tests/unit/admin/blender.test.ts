import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Net } from "../../../admin/blender/net.ts";
import { fetchNet } from "../../../admin/blender/net.ts";
import { PrivateBlender } from "../../../admin/blender/privateBlender.ts";
import { PythonBlender } from "../../../admin/blender/pythonBlender.ts";
import { runProcess } from "../../../admin/blender/runProcess.ts";
import { blenderBuild, downloadedBlender, extensionResources, pythonPackages } from "../../../admin/blender/tools.ts";
import type { ToolsPlace } from "../../../admin/blender/tools.ts";
import { tarUnpack } from "../../../admin/blender/unpack.ts";

const temporary = (prefix: string) => mkdtemp(join(tmpdir(), prefix));

/** A program, as Node runs it, that prints its arguments and what BLENDER_USER_RESOURCES says, then fails if asked to. */
const ECHO = `
const args = process.argv.slice(1);
console.log("args " + JSON.stringify(args));
console.error("resources " + (process.env.BLENDER_USER_RESOURCES ?? "none"));
if (args.includes("fail")) process.exit(3);
`;

/** Longer than Node takes to start on a slow machine and than the slow program below is silent, shorter than all it says takes. */
const HANGS_MS = 3000;

describe("running a program", () => {
  it("tells each line it prints, from both its outputs", async () => {
    const lines: string[] = [];
    await runProcess(process.execPath, ["-e", "process.stdout.write('a\\nb'); process.stderr.write('c\\n')"], {}, (line) => lines.push(line));
    expect(lines.sort()).toEqual(["a", "b", "c"]);
  });

  it("fails with its last lines when it ends with an error, or can't start", async () => {
    await expect(runProcess(process.execPath, ["-e", "console.log('broke'); process.exit(2)"], {}, () => undefined)).rejects.toThrow(/broke/);
    await expect(runProcess(join(tmpdir(), "no-such-program"), [], {}, () => undefined)).rejects.toThrow();
  });

  it("stops one that hangs, so that what waits for its turn gets it, but not one that is only slow", async () => {
    const lines: string[] = [];
    const listeners = process.listenerCount("exit");
    const hanging = runProcess(process.execPath, ["-e", "console.log('begun'); setInterval(() => {}, 1000)"], {}, (line) => lines.push(line), HANGS_MS);
    const slow = runProcess(process.execPath, ["-e", "let left = 5; const talk = setInterval(() => { console.log(left); if (--left === 0) clearInterval(talk); }, 800)"], {}, () => undefined, HANGS_MS);
    await Promise.all([expect(hanging).rejects.toThrow(/begun/), expect(slow).resolves.toBeUndefined()]);
    expect(lines).toEqual(["begun"]);
    await expect.poll(() => process.listenerCount("exit")).toBe(listeners);
  });
});

describe("Blender as a Python module", () => {
  it("runs the script with its arguments, and its extensions where it was told", async () => {
    const lines: string[] = [];
    await new PythonBlender([process.execPath, "-e", ECHO], "/ext").run("make.py", ["a", "b"], (line) => lines.push(line));
    expect(lines).toContain(`args ${JSON.stringify(["make.py", "a", "b"])}`);
    expect(lines).toContain("resources /ext");
  });

  it("leaves the extensions to the module's own when it was given none", async () => {
    const lines: string[] = [];
    await new PythonBlender([process.execPath, "-e", ECHO], null).run("make.py", [], (line) => lines.push(line));
    expect(lines.some((line) => line.startsWith("resources") && !line.endsWith("/ext"))).toBe(true);
  });
});

describe("a private Blender", () => {
  it("gets the program, its extensions and the scripts' packages ready, then runs the script in the background with them", async () => {
    const asked: string[] = [];
    const ran: unknown[] = [];
    const blender = new PrivateBlender(
      () => {
        asked.push("program");
        return Promise.resolve("/tools/blender");
      },
      () => {
        asked.push("extensions");
        return Promise.resolve("/private");
      },
      () => {
        asked.push("packages");
        return Promise.resolve("/packages");
      },
      (command, args, env, say) => {
        ran.push({ command, args, env });
        say("made");
        return Promise.resolve();
      },
    );
    const lines: string[] = [];
    await blender.run("make.py", ["out.glb"], (line) => lines.push(line));
    expect(asked).toEqual(["program", "extensions", "packages"]);
    expect(ran).toEqual([{ command: "/tools/blender", args: ["--background", "--python-use-system-env", "--python-exit-code", "1", "--python", "make.py", "--", "out.glb"], env: { BLENDER_USER_RESOURCES: "/private", PYTHONPATH: "/packages" } }]);
    expect(lines).toEqual(["made"]);
  });
});

describe("Blender's builds", () => {
  const release = { version: "5.3.1" };

  it("are a zip on Windows and a tar.xz on Linux, and none that can be unpacked on a Mac", () => {
    expect(blenderBuild(release, "win32", "x64")?.archive).toBe("blender-5.3.1-windows-x64.zip");
    expect(blenderBuild(release, "win32", "arm64")?.archive).toBe("blender-5.3.1-windows-arm64.zip");
    expect(blenderBuild(release, "linux", "x64")?.archive).toBe("blender-5.3.1-linux-x64.tar.xz");
    expect(blenderBuild(release, "linux", "arm64")).toBeNull();
    expect(blenderBuild(release, "darwin", "arm64")).toBeNull();
  });
});

/** Packs a folder's contents into a gzipped tar with the system's tar, as a download would bring it. */
function packed(from: string, archive: string): Buffer {
  execFileSync("tar", ["-czf", archive, "-C", from, "."]);
  return readFileSync(archive);
}

/** A net that serves files from memory, recording what was asked for. */
function memoryNet(files: Record<string, Buffer | string>): Net & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    async download(url, to, say) {
      asked.push(url);
      const file = files[url];
      if (file === undefined) throw new Error(`no ${url}`);
      say("downloading");
      await writeFile(to, file);
    },
    text(url) {
      asked.push(url);
      const file = files[url];
      return file === undefined ? Promise.reject(new Error(`no ${url}`)) : Promise.resolve(String(file));
    },
  };
}

describe("downloading Blender", () => {
  const release = { version: "5.3.1" };
  const build = { archive: "blender-5.3.1-linux-x64.tar.xz", executable: join("blender-5.3.1-linux-x64", "blender") };
  const archiveUrl = "https://download.blender.org/release/Blender5.3/blender-5.3.1-linux-x64.tar.xz";
  const sumsUrl = "https://download.blender.org/release/Blender5.3/blender-5.3.1.sha256";

  async function blenderArchive(): Promise<Buffer> {
    const source = await temporary("source-");
    await mkdir(join(source, "blender-5.3.1-linux-x64"));
    await writeFile(join(source, "blender-5.3.1-linux-x64", "blender"), "program");
    return packed(source, join(await temporary("archive-"), "b.tar.gz"));
  }

  const sumOf = (data: Buffer) => createHash("sha256").update(data).digest("hex");

  it("downloads, checks and unpacks it once, and finds it ready after that", async () => {
    const folder = await temporary("tools-");
    const archive = await blenderArchive();
    const net = memoryNet({ [archiveUrl]: archive, [sumsUrl]: `0000  blender-5.3.1-windows-x64.zip\n${sumOf(archive)}  ${build.archive}\n` });
    const place: ToolsPlace = { folder, net, unpack: tarUnpack("linux", undefined) };
    const lines: string[] = [];
    const executable = await downloadedBlender(place, release, build)((line) => lines.push(line));
    expect(await readFile(executable, "utf8")).toBe("program");
    expect(lines).toContain("downloading");
    expect(await readdir(join(folder, "downloads"))).toEqual([]);
    const again = downloadedBlender(place, release, build);
    expect(await again(() => undefined)).toBe(executable);
    expect(net.asked).toEqual([archiveUrl, sumsUrl]);
  });

  it("asks only once while it is still getting ready", async () => {
    const folder = await temporary("tools-");
    const archive = await blenderArchive();
    const net = memoryNet({ [archiveUrl]: archive, [sumsUrl]: `${sumOf(archive)}  ${build.archive}\n` });
    const ready = downloadedBlender({ folder, net, unpack: tarUnpack("linux", undefined) }, release, build);
    const [first, second] = await Promise.all([ready(() => undefined), ready(() => undefined)]);
    expect(first).toBe(second);
    expect(net.asked).toEqual([archiveUrl, sumsUrl]);
  });

  it("refuses an archive that doesn't match the checksum, and tries again the next time", async () => {
    const folder = await temporary("tools-");
    const net = memoryNet({ [archiveUrl]: await blenderArchive(), [sumsUrl]: `abc  ${build.archive}\n` });
    const ready = downloadedBlender({ folder, net, unpack: tarUnpack("linux", undefined) }, release, build);
    await expect(ready(() => undefined)).rejects.toThrow(/checksum/);
    expect(existsSync(join(folder, "downloads", build.archive))).toBe(false);
    await expect(ready(() => undefined)).rejects.toThrow(/checksum/);
    expect(net.asked).toHaveLength(4);
  });

  it("says what to do where it can't be downloaded", async () => {
    const ready = downloadedBlender({ folder: await temporary("tools-"), net: memoryNet({}), unpack: tarUnpack("linux", undefined) }, release, null);
    await expect(ready(() => undefined)).rejects.toThrow(/BLENDER/);
  });
});

describe("installing an extension", () => {
  const extension = { repository: "makers/addon-repo", commit: "abc123", folder: "src/addon", name: "addon" };
  const url = "https://codeload.github.com/makers/addon-repo/tar.gz/abc123";

  it("puts its folder where Blender looks for the user's extensions, once", async () => {
    const source = await temporary("source-");
    await mkdir(join(source, "addon-repo-abc123", "src", "addon"), { recursive: true });
    await writeFile(join(source, "addon-repo-abc123", "src", "addon", "__init__.py"), "# the add-on");
    const net = memoryNet({ [url]: packed(source, join(await temporary("archive-"), "a.tar.gz")) });
    const place: ToolsPlace = { folder: await temporary("tools-"), net, unpack: tarUnpack("linux", undefined) };
    const resources = await extensionResources(place, extension)(() => undefined);
    expect(await readFile(join(resources, "extensions", "user_default", "addon", "__init__.py"), "utf8")).toBe("# the add-on");
    expect(await extensionResources(place, extension)(() => undefined)).toBe(resources);
    expect(net.asked).toEqual([url]);
  });
});

describe("installing the scripts' Python packages", () => {
  const ran: { command: string; args: readonly string[] }[] = [];
  const installing = (command: string, args: readonly string[]) => {
    ran.push({ command, args });
    return Promise.resolve();
  };

  it("has Blender's own Python install them into a folder of the tools, once, and again into another when the list changes", async () => {
    ran.length = 0;
    const tools = await temporary("tools-");
    const requirements = join(tools, "requirements.txt");
    await writeFile(requirements, "scipy==1\n");
    const place: ToolsPlace = { folder: tools, net: memoryNet({}), unpack: tarUnpack("linux", undefined) };
    const source = { requirements, installer: "/pipeline/install_packages.py" };
    const program = () => Promise.resolve("/tools/blender");
    const first = await pythonPackages(place, program, source, installing)(() => undefined);
    expect(dirname(first)).toBe(tools);
    expect(ran).toEqual([{ command: "/tools/blender", args: ["--background", "--python-exit-code", "1", "--python", "/pipeline/install_packages.py", "--", requirements, first] }]);
    expect(await pythonPackages(place, program, source, installing)(() => undefined)).toBe(first);
    expect(ran).toHaveLength(1);
    await writeFile(requirements, "scipy==2\n");
    const second = await pythonPackages(place, program, source, installing)(() => undefined);
    expect(second).not.toBe(first);
    expect(ran).toHaveLength(2);
  });

  it("tries again next time when installing failed", async () => {
    const tools = await temporary("tools-");
    const requirements = join(tools, "requirements.txt");
    await writeFile(requirements, "scipy==1\n");
    const place: ToolsPlace = { folder: tools, net: memoryNet({}), unpack: tarUnpack("linux", undefined) };
    let fails = true;
    const flaky = () => (fails ? Promise.reject(new Error("offline")) : Promise.resolve());
    const packages = pythonPackages(place, () => Promise.resolve("/tools/blender"), { requirements, installer: "/i.py" }, flaky);
    await expect(packages(() => undefined)).rejects.toThrow();
    fails = false;
    expect(dirname(await packages(() => undefined))).toBe(tools);
  });
});

describe("unpacking", () => {
  it("uses Windows' own tar on Windows", async () => {
    const lines: string[] = [];
    const unpack = tarUnpack("win32", dirname(dirname(process.execPath)));
    await expect(unpack("a.zip", "out", (line) => lines.push(line))).rejects.toThrow(/tar\.exe/);
  });
});

describe("downloading over the network", () => {
  let server: Server | null = null;

  afterEach(() => {
    server?.close();
    server = null;
  });

  async function serving(body: Buffer): Promise<string> {
    server = createServer((request, response) => {
      if (request.url === "/missing") {
        response.statusCode = 404;
        response.end();
        return;
      }
      response.setHeader("Content-Length", String(body.length));
      response.end(body);
    });
    await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it("saves a download into a file, saying how far it has got, and reads text", async () => {
    const body = Buffer.alloc(1024 * 1024, 7);
    const base = await serving(body);
    const net = fetchNet((url) => fetch(url));
    const to = join(await temporary("download-"), "file.bin");
    const lines: string[] = [];
    await net.download(`${base}/file.bin`, to, (line) => lines.push(line));
    expect((await readFile(to)).equals(body)).toBe(true);
    expect(lines.at(-1)).toContain("100%");
    expect(await net.text(`${base}/sums`)).toHaveLength(body.length);
    await expect(net.text(`${base}/missing`)).rejects.toThrow(/404/);
  });
});
