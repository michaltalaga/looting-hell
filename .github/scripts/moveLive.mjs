// Moves the branch live forward to a commit that passed CI (.github/workflows/ci.yml).
// Cloudflare deploys live, so only tested commits reach players. Forwards only and
// never by force: an older commit, checked later, leaves a newer one live.
// Tests: node --test ".github/scripts/*.test.mjs"
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const LIVE_BRANCH = "live";

/** What moveLive did to live. */
export const Moved = Object.freeze({
  created: "created",
  forward: "forward",
  alreadyThere: "alreadyThere",
  alreadyAhead: "alreadyAhead",
});

/** live holds commits that the tested commit doesn't, so moving it would drop them. */
export class LiveDivergedError extends Error {}

/** A GitHub API call that failed. */
export class GitHubApiError extends Error {
  constructor(method, path, status) {
    super(`${method} ${path} failed with HTTP ${status}.`);
    this.status = status;
  }
}

/**
 * @typedef {"ahead" | "behind" | "identical" | "diverged"} Standing  Where a commit stands against another.
 * @typedef {object} Branches  The branches of one repository.
 * @property {(name: string) => Promise<string | undefined>} tip  The commit a branch points at; undefined if there is no such branch.
 * @property {(name: string, commit: string) => Promise<void>} create
 * @property {(name: string, commit: string) => Promise<void>} fastForward  Refused unless it is a fast-forward.
 * @property {(base: string, head: string) => Promise<Standing>} compare  Where head stands against base.
 */

/**
 * Moves live to `commit` when that is forwards, and creates live when there is none.
 * @param {Branches} branches
 * @param {string} commit
 * @returns {Promise<string>} One of Moved.
 */
export async function moveLive(branches, commit) {
  const tip = await branches.tip(LIVE_BRANCH);
  if (tip === undefined) {
    await branches.create(LIVE_BRANCH, commit);
    return Moved.created;
  }
  const standing = await branches.compare(tip, commit);
  switch (standing) {
    case "ahead":
      await branches.fastForward(LIVE_BRANCH, commit);
      return Moved.forward;
    case "identical":
      return Moved.alreadyThere;
    case "behind":
      return Moved.alreadyAhead;
    default:
      throw new LiveDivergedError(
        `${LIVE_BRANCH} holds commits that ${commit} doesn't, so it was not moved. Bring them into main, or move ${LIVE_BRANCH} back by hand.`,
      );
  }
}

const NOT_FOUND = 404;

/**
 * Branches over GitHub's REST API.
 * @param {{ fetch: typeof fetch, apiUrl: string, repository: string, token: string }} options
 * @returns {Branches}
 */
export function gitHubBranches({ fetch, apiUrl, repository, token }) {
  function send(method, path, body) {
    return fetch(`${apiUrl}/repos/${repository}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function json(method, path, body) {
    const response = await send(method, path, body);
    if (!response.ok) throw new GitHubApiError(method, path, response.status);
    return response.json();
  }

  return {
    async tip(name) {
      const path = `/git/ref/heads/${name}`;
      const response = await send("GET", path);
      if (response.status === NOT_FOUND) return undefined;
      if (!response.ok) throw new GitHubApiError("GET", path, response.status);
      return (await response.json()).object.sha;
    },
    async create(name, commit) {
      await json("POST", "/git/refs", { ref: `refs/heads/${name}`, sha: commit });
    },
    async fastForward(name, commit) {
      await json("PATCH", `/git/refs/heads/${name}`, { sha: commit, force: false });
    },
    async compare(base, head) {
      return (await json("GET", `/compare/${base}...${head}?per_page=1`)).status;
    },
  };
}

const REPORTS = {
  [Moved.created]: (commit) => `${LIVE_BRANCH} is new, at ${commit}.`,
  [Moved.forward]: (commit) => `${LIVE_BRANCH} moved forward to ${commit}.`,
  [Moved.alreadyThere]: (commit) => `${LIVE_BRANCH} is at ${commit} already.`,
  [Moved.alreadyAhead]: (commit) => `${LIVE_BRANCH} holds ${commit} already, and newer commits.`,
};

/** Composition root, run by the workflow with GitHub Actions' environment. */
async function main(env) {
  const commit = env.GITHUB_SHA;
  const branches = gitHubBranches({
    fetch,
    apiUrl: env.GITHUB_API_URL,
    repository: env.GITHUB_REPOSITORY,
    token: env.GH_TOKEN,
  });
  try {
    const report = REPORTS[await moveLive(branches, commit)](commit);
    console.log(report);
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${report}\n`);
  } catch (error) {
    if (!(error instanceof LiveDivergedError)) throw error;
    console.log(`::error::${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.env);
