/** What a Cloudflare Workers Builds trigger runs, and when. */
export interface TriggerSettings {
  readonly name: string;
  readonly branch: string;
  readonly rootDirectory: string;
  readonly buildCommand: string;
  readonly deployCommand: string;
  readonly buildCachingEnabled: boolean;
  /** Build watch paths, from the repository root. A push deploys only if it changes a file that matches an include and no exclude. */
  readonly watchPaths: WatchPaths;
}

/** Cloudflare build watch paths. A `*` at the start or end of a rule matches any characters. */
export interface WatchPaths {
  readonly include: readonly string[];
  readonly exclude: readonly string[];
}

/** The GitHub repository Cloudflare builds from. */
export interface RepositorySettings {
  readonly ownerId: string;
  readonly ownerName: string;
  readonly repoId: string;
  readonly repoName: string;
}

/** Everything the git deploy setup needs to know. The Worker itself is described in wrangler.jsonc. */
export interface GitDeploySettings {
  readonly accountId: string;
  readonly workerName: string;
  readonly compatibilityDate: string;
  readonly repository: RepositorySettings;
  /** The name of a build token already on the account: Cloudflare deploys with it. */
  readonly buildTokenName: string;
  readonly trigger: TriggerSettings;
}

/** The game's Worker, deployed by Cloudflare on every push to main. Account and Worker match game/wrangler.jsonc. */
export const GIT_DEPLOY: GitDeploySettings = {
  accountId: "8a69092c2dc815c05f705ceb02f2e2b5",
  workerName: "looting-hell",
  compatibilityDate: "2026-12-01",
  repository: { ownerId: "10220151", ownerName: "michaltalaga", repoId: "1495587425", repoName: "looting-hell" },
  buildTokenName: "looting-hell-deploy",
  trigger: {
    name: "Deploy main",
    branch: "main",
    rootDirectory: "/game",
    buildCommand: "",
    deployCommand: "npm run deploy",
    buildCachingEnabled: true,
    // Only changes to the game itself deploy. Docs, prompts, workflows, prototypes, tests and this setup don't.
    watchPaths: {
      include: ["game/*"],
      exclude: [
        "game/tests/*",
        "game/infra/*",
        "game/playwright.config.ts",
        "game/vitest.config.ts",
        "game/tsconfig.tests.json",
      ],
    },
  },
};
