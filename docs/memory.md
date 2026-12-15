# Shared memory

Lasting decisions, Michal's preferences and hard-won facts, one line each. Every session loads this file through `CLAUDE.md`. Don't repeat what the code, `CLAUDE.md` or the git history already says.

## Decisions

- Claude runs in GitHub Actions only to fix failing Dependabot PRs and for the weekly docs cleanup, never on anyone else's PR: those runs hold secrets and a write token.
- Docs cleanup reaches `main` through a pull request that Michal reviews, because it deletes text. All other work merges straight into `main`.
- Deploys come from `live`, which only CI moves, after the tests pass on `main`: the same setup as Michal's taiverns repository, chosen for having no polling or waiting.

## Preferences

- Node: always the latest release, pinned in `game/.nvmrc`.
- Michal writes in Polish; always reply in English.

## Learned

- The Claude Actions secret `CLAUDE_CODE_OAUTH_TOKEN` comes from `claude setup-token` on Michal's account.
- E2E in a Claude cloud session: Playwright's own browser isn't installed. Run it with a temporary config whose `launchOptions.executablePath` is `/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell`; the full `/opt/pw-browsers/chromium` fails every test on a favicon 404.
- Lint is oxlint, not ESLint: typescript-eslint doesn't support TypeScript 7 (checked 2026-12). oxlint's type-aware rules run on tsgolint, which does.
- Taiverns (image generation) from a cloud session: the client (`@taiverns/client`) needs Node 26 (`source /opt/nvm/nvm.sh && nvm install 26`; the session has 22) and `NODE_USE_ENV_PROXY=1`, and the tAIvern needs a store, since only HTTPS gets out and the direct link to a peon is UDP. The tAIvern's store is Michal's OneDrive. The key never goes in a plain variable (Michal's choice): it is a network secret (`Authorization: Bearer`) for the Taiverns host, and `TAIVERNS_URL` holds `https://x@<host>/pools/<pool>`, `x` a placeholder the proxy's key replaces. OneDrive's file-link hosts must be allowed too.
