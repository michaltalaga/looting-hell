import { join } from "node:path";
import type { Blender } from "./blender.ts";
import { fetchNet } from "./net.ts";
import { PrivateBlender } from "./privateBlender.ts";
import { PythonBlender } from "./pythonBlender.ts";
import { blenderBuild, downloadedBlender, extensionResources, pythonPackages } from "./tools.ts";
import type { BlenderRelease, ExtensionSource, PythonPackagesSource } from "./tools.ts";
import { tarUnpack } from "./unpack.ts";

/** What decides which Blender runs: the environment, the computer, and the release and extension wanted. */
export interface BlenderChoice {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly platform: NodeJS.Platform;
  readonly arch: string;
  /** Where downloaded tools are kept, outside every checkout so worktrees share them. */
  readonly toolsFolder: string;
  readonly release: BlenderRelease;
  readonly extension: ExtensionSource;
  /** The Python packages the pipeline's scripts need, installed beside a Blender the editor runs itself. */
  readonly packages: PythonPackagesSource;
  readonly fetch: (url: string) => Promise<Response>;
}

/**
 * The Blender the editor runs. By default its own private copy, downloaded on first use. `BLENDER`
 * names a Blender program already installed to use instead. `ADMIN_BLENDER_COMMAND` names a command
 * that runs a script with Python's bpy module (as a cloud session has it, or a test's stand-in), with
 * `ADMIN_BLENDER_RESOURCES` where its extensions are; that Python has the packages the scripts need already.
 */
export function chosenBlender(choice: BlenderChoice): Blender {
  const { env } = choice;
  const command = env["ADMIN_BLENDER_COMMAND"]?.trim();
  if (command) return new PythonBlender(command.split(/\s+/), env["ADMIN_BLENDER_RESOURCES"] ?? null);
  const place = { folder: choice.toolsFolder, net: fetchNet(choice.fetch), unpack: tarUnpack(choice.platform, env["SystemRoot"]) };
  const installed = env["BLENDER"];
  const executable = installed ? () => Promise.resolve(installed) : downloadedBlender(place, choice.release, blenderBuild(choice.release, choice.platform, choice.arch));
  return new PrivateBlender(executable, extensionResources(place, choice.extension), pythonPackages(place, executable, choice.packages));
}

/** Where an app keeps a user's own cache: in Windows' local application data, or the XDG cache elsewhere. */
export function userCacheFolder(env: Readonly<Record<string, string | undefined>>, home: string, app: string): string {
  return join(env["LOCALAPPDATA"] ?? env["XDG_CACHE_HOME"] ?? join(home, ".cache"), app);
}
