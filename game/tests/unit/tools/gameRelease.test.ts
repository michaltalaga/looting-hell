import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gameRelease, releaseIn } from "../../../tools/site/gameRelease.ts";

const LAST_CHANGE = "2026-12-25T12:00:00Z";
const IDENTITY = { GIT_AUTHOR_NAME: "Someone", GIT_AUTHOR_EMAIL: "someone@example.com", GIT_COMMITTER_NAME: "Someone", GIT_COMMITTER_EMAIL: "someone@example.com", GIT_COMMITTER_DATE: LAST_CHANGE };

describe("the release a build of the game is", () => {
  let folder: string;
  /** The repository on GitHub's side, which builds are made from clones of. */
  let origin: string;
  const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], { cwd, stdio: "pipe", env: { ...process.env, ...IDENTITY } });
  const commit = (file: string, text: string) => {
    writeFileSync(join(origin, file), text);
    git(origin, "add", "--all");
    git(origin, "commit", "--quiet", "--no-verify", "-m", file);
  };
  const clone = (...options: string[]): string => {
    const copy = join(folder, "clone");
    git(folder, "clone", "--quiet", ...options, pathToFileURL(origin).href, copy);
    return copy;
  };

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "release-"));
    origin = join(folder, "origin");
    mkdirSync(origin);
    git(origin, "init", "--quiet");
    commit("package.json", JSON.stringify({ version: "0.1.0" }));
    git(origin, "tag", "v0.1.0");
    commit("main.ts", `import RELEASE from "virtual:game-release"; document.title = RELEASE.version;`);
    git(origin, "tag", "v0.1.1");
    commit("index.html", `<!doctype html><html><body><script type="module" src="/main.ts"></script></body></html>`);
  });
  afterEach(() => rmSync(folder, { recursive: true }));

  it("is the one about to be made of it, with the day of its last change", () => {
    const { version, changedAt } = releaseIn(clone());
    expect(version).toBe("v0.1.2");
    expect(new Date(changedAt)).toEqual(new Date(LAST_CHANGE));
  });

  it("is the one made of it already", () => {
    git(origin, "tag", "v0.1.2");
    expect(releaseIn(clone()).version).toBe("v0.1.2");
  });

  it("is found from a clone without tags too, of the last commit alone or of all", () => {
    for (const options of [["--depth=1"], ["--no-tags"]]) {
      const copy = clone(...options);
      expect(releaseIn(copy).version).toBe("v0.1.2");
      rmSync(copy, { recursive: true });
    }
  });

  it("is that of the code there is, where newer releases are known of but weren't pulled, or only a part of the way", () => {
    git(origin, "tag", "v0.1.2");
    const copy = clone();
    for (const file of ["one", "two", "three"]) commit(file, file);
    git(origin, "tag", "v0.1.3");
    commit("four", "four");
    git(origin, "tag", "v0.1.4");
    git(copy, "fetch", "--quiet", "--tags");
    expect(releaseIn(copy).version).toBe("v0.1.2");
    git(copy, "merge", "--quiet", "--ff-only", "v0.1.3~1");
    expect(releaseIn(copy).version).toBe("v0.1.3");
    git(copy, "merge", "--quiet", "--ff-only", "v0.1.4");
    expect(releaseIn(copy).version).toBe("v0.1.4");
  });

  it("has no number when the tags can't be had, but still its day", () => {
    const copy = clone("--depth=1");
    rmSync(origin, { recursive: true });
    const { version, changedAt } = releaseIn(copy);
    expect(version).toBeNull();
    expect(new Date(changedAt)).toEqual(new Date(LAST_CHANGE));
  });

  it("is told to the game's code", async () => {
    await build({ root: origin, configFile: false, logLevel: "silent", plugins: [gameRelease(origin)] });
    const assets = join(origin, "dist", "assets");
    expect(readdirSync(assets).map((file) => readFileSync(join(assets, file), "utf8")).join("")).toContain("v0.1.2");
  });
});
