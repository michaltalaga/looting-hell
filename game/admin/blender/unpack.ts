import { join } from "node:path";
import { runProcess } from "./runProcess.ts";

/** Unpacks an archive (zip, tar.gz or tar.xz) into a folder. */
export type Unpack = (archive: string, into: string, say: (line: string) => void) => Promise<void>;

/**
 * Unpacks with the system's tar, which every Windows since 2018 has (and reads zip files) and every
 * Linux has. On Windows, Windows' own, since a tar of Git's may come first on the path and reads no zip.
 */
export function tarUnpack(platform: NodeJS.Platform, systemRoot: string | undefined): Unpack {
  const tar = platform === "win32" && systemRoot ? join(systemRoot, "System32", "tar.exe") : "tar";
  return (archive, into, say) => runProcess(tar, ["-xf", archive, "-C", into], {}, say);
}
