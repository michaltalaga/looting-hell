import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Net } from "./net.ts";
import type { Ready } from "./privateBlender.ts";
import { runProcess } from "./runProcess.ts";
import type { RunProcess } from "./runProcess.ts";
import type { Unpack } from "./unpack.ts";

/** Where the private tools live, how to download them, and how to unpack them. */
export interface ToolsPlace {
  readonly folder: string;
  readonly net: Net;
  readonly unpack: Unpack;
}

/** A Blender release, as blender.org publishes it. */
export interface BlenderRelease {
  readonly version: string;
}

/** The build of a release for one platform: the archive, and the program inside it. */
export interface BlenderBuild {
  readonly archive: string;
  readonly executable: string;
}

/**
 * The build blender.org publishes for this platform, or null where none can be unpacked here (a Mac's
 * comes as a disk image): there the developer points the editor at their own Blender.
 */
export function blenderBuild(release: BlenderRelease, platform: NodeJS.Platform, arch: string): BlenderBuild | null {
  const name = (system: string) => `blender-${release.version}-${system}-${arch === "arm64" ? "arm64" : "x64"}`;
  if (platform === "win32") return { archive: `${name("windows")}.zip`, executable: join(name("windows"), "blender.exe") };
  if (platform === "linux" && arch === "x64") return { archive: `${name("linux")}.tar.xz`, executable: join(name("linux"), "blender") };
  return null;
}

function releaseFolderUrl(release: BlenderRelease): string {
  const [major, minor] = release.version.split(".");
  return `https://download.blender.org/release/Blender${major}.${minor}`;
}

/**
 * Downloads and unpacks a Blender release into the tools folder the first time it is asked for,
 * checking the archive against the checksums blender.org publishes beside it.
 */
export function downloadedBlender(place: ToolsPlace, release: BlenderRelease, build: BlenderBuild | null): Ready {
  return once(async (say) => {
    if (!build) throw new Error("Blender can't be downloaded for this computer. Install Blender and start the editor with BLENDER set to its program.");
    const home = join(place.folder, `blender-${release.version}`);
    const executable = join(home, build.executable);
    if (await exists(join(home, READY))) return executable;
    const url = `${releaseFolderUrl(release)}/${build.archive}`;
    say(`Downloading Blender ${release.version} (once; it is kept in ${place.folder})`);
    const archive = await downloaded(place, url, build.archive, say);
    const sums = await place.net.text(`${releaseFolderUrl(release)}/blender-${release.version}.sha256`);
    const expected = sums.split("\n").find((line) => line.trim().endsWith(build.archive))?.split(/\s+/)[0];
    const actual = await sha256(archive);
    if (expected !== actual) {
      await rm(archive, { force: true });
      throw new Error(`The download of ${build.archive} doesn't match blender.org's checksum`);
    }
    await unpackedInto(place, archive, home, `Unpacking Blender ${release.version}…`, say);
    return executable;
  });
}

/** A commit of an extension's repository on GitHub, and the folder in it that is the extension. */
export interface ExtensionSource {
  readonly repository: string;
  readonly commit: string;
  readonly folder: string;
  readonly name: string;
}

/**
 * Blender's private resources folder, with the extension from its pinned commit installed where
 * Blender looks for the user's own extensions, the first time it is asked for.
 */
export function extensionResources(place: ToolsPlace, extension: ExtensionSource): Ready {
  return once(async (say) => {
    const resources = join(place.folder, "blender-user");
    const marker = join(resources, `${extension.name}-${extension.commit}`);
    if (await exists(marker)) return resources;
    const [, repositoryName] = extension.repository.split("/");
    const archiveName = `${repositoryName}-${extension.commit}.tar.gz`;
    say(`Downloading ${extension.name} (once)`);
    const archive = await downloaded(place, `https://codeload.github.com/${extension.repository}/tar.gz/${extension.commit}`, archiveName, say);
    const unpacked = join(place.folder, "downloads", `${extension.name}-unpacked`);
    await unpackedInto(place, archive, unpacked, `Unpacking ${extension.name}…`, say);
    const installed = join(resources, "extensions", "user_default", extension.name);
    await rm(installed, { recursive: true, force: true });
    await mkdir(join(resources, "extensions", "user_default"), { recursive: true });
    await rename(join(unpacked, `${repositoryName}-${extension.commit}`, extension.folder), installed);
    await rm(unpacked, { recursive: true, force: true });
    await writeFile(marker, "");
    return resources;
  });
}

/** The Python packages the pipeline's scripts import beyond Blender's own (numpy comes with it): a requirements file, and the script that installs it. */
export interface PythonPackagesSource {
  readonly requirements: string;
  readonly installer: string;
}

/** How many characters of the requirements' hash name the folder they are installed in. */
const PACKAGES_HASH_LENGTH = 12;

/**
 * A folder of the Python packages the pipeline's scripts need, installed by Blender's own Python the first time it is
 * asked for: into the tools folder, never into Blender, so an installed Blender is left as it was. A changed list is
 * installed again, into a folder of its own.
 */
export function pythonPackages(place: ToolsPlace, executable: Ready, source: PythonPackagesSource, run: RunProcess = runProcess): Ready {
  return once(async (say) => {
    const listed = await readFile(source.requirements, "utf8");
    const folder = join(place.folder, `python-packages-${createHash("sha256").update(listed).digest("hex").slice(0, PACKAGES_HASH_LENGTH)}`);
    if (await exists(join(folder, READY))) return folder;
    const blender = await executable(say);
    say("Installing the Python packages the pipeline needs (once)");
    await rm(folder, { recursive: true, force: true });
    await mkdir(folder, { recursive: true });
    await run(blender, ["--background", "--python-exit-code", "1", "--python", source.installer, "--", source.requirements, folder], {}, say);
    await writeFile(join(folder, READY), "");
    return folder;
  });
}

/** Marks a folder whose unpacking finished, so one cut off half way is unpacked again. */
const READY = "ready";

async function downloaded(place: ToolsPlace, url: string, name: string, say: (line: string) => void): Promise<string> {
  const downloads = join(place.folder, "downloads");
  await mkdir(downloads, { recursive: true });
  const archive = join(downloads, name);
  const partial = `${archive}.part`;
  await place.net.download(url, partial, say);
  await rename(partial, archive);
  return archive;
}

async function unpackedInto(place: ToolsPlace, archive: string, into: string, saying: string, say: (line: string) => void): Promise<void> {
  say(saying);
  await rm(into, { recursive: true, force: true });
  await mkdir(into, { recursive: true });
  await place.unpack(archive, into, say);
  await rm(archive, { force: true });
  await writeFile(join(into, READY), "");
}

/** Runs the work the first time only; a failure lets the next call try again. */
function once(work: Ready): Ready {
  let result: Promise<string> | null = null;
  return (say) => {
    result ??= work(say).catch((error: unknown) => {
      result = null;
      throw error;
    });
    return result;
  };
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function sha256(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}
