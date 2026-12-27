import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Logger, Plugin } from "vite";
import { gitHistory } from "../../infra/release/gitHistory.ts";
import type { Tag } from "../../infra/release/history.ts";
import { nextRelease } from "../../infra/release/nextRelease.ts";
import type { GameRelease } from "../../src/application/title/gameRelease.ts";

/** What the game's code imports its release as (`src/infrastructure/site/gameRelease.d.ts`). */
const RELEASE = "virtual:game-release";
const RESOLVED_RELEASE = `\0${RELEASE}`;

/** Runs git in the app's folder and gives what it prints. */
type Git = (...args: string[]) => string;

/** Whether only a part of the history was cloned. */
const isShallow = (git: Git): boolean => git("rev-parse", "--is-shallow-repository") === "true";

/** Tells the game, whose code is in this folder, which release it is, so it can show it. */
export function gameRelease(appFolder: string): Plugin {
  let logger: Logger;
  return {
    name: "game-release",
    configResolved(config) {
      logger = config.logger;
    },
    resolveId: (id) => (id === RELEASE ? RESOLVED_RELEASE : null),
    load(id) {
      if (id !== RESOLVED_RELEASE) return null;
      const release = releaseIn(appFolder);
      logger.info(`The game's release: ${release.version ?? "not known, as its repository's tags can't be fetched"}`);
      return `export default ${JSON.stringify(release)};`;
    },
  };
}

/**
 * Which release the app in this folder is. A deploy is built while the workflow "Release" is still making its release, so
 * the number is worked out the same way here, not read from a tag that may not be there yet.
 */
export function releaseIn(appFolder: string): GameRelease {
  const git: Git = (...args) => execFileSync("git", args, { cwd: appFolder, encoding: "utf8", stdio: "pipe" }).trim();
  const changedAt = git("show", "--no-patch", "--format=%cI", "HEAD");
  const known = gitHistory(appFolder);
  if (known.tags().length === 0 && !fetchTags(git)) return { version: null, changedAt };
  const history = { ...known, tags: () => releasesBefore(git, known.tags()) };
  const { version: appVersion } = JSON.parse(readFileSync(join(appFolder, "package.json"), "utf8")) as { version: string };
  // Cloudflare builds the site only when something deployed changed, so any change makes a release.
  const release = nextRelease({ history, appVersion, deploys: () => true });
  return { version: release?.tag ?? null, changedAt };
}

/**
 * The tags of the commits that this copy's code is made of. A pull that stops halfway has fetched the newer releases' tags
 * without their code, which would pass for the release after them. A clone of the last commit alone doesn't know what
 * came before it, and is made only to build the newest: every tag counts there.
 */
function releasesBefore(git: Git, tags: readonly Tag[]): readonly Tag[] {
  if (isShallow(git)) return tags;
  const reached = new Set(git("tag", "--merged", "HEAD").split("\n"));
  return tags.filter(({ name }) => reached.has(name));
}

/** Fetches the tags, which the clones that Cloudflare and CI build from come without; from a clone of the last commit alone, only what the tags name. */
function fetchTags(git: Git): boolean {
  try {
    git("fetch", "--quiet", ...(isShallow(git) ? ["--depth=1", "--filter=blob:none"] : []), "origin", "refs/tags/*:refs/tags/*");
    return true;
  } catch {
    return false;
  }
}
