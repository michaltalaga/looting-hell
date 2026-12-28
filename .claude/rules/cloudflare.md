# Cloudflare: deploy and browser tests

The app runs on Cloudflare Workers. These rules, the deploy setup and the browser test setup come from the Copier template `michaltalaga/cloudflare-app-template` (answers in `.copier-answers.cloudflare.yml`). A generic improvement belongs there: change it in the template, then pull it in with `node scripts/update-templates.ts`, which updates every template this project is made from.

## How a change reaches users

CI tests work on its branch before it is in `main` (CLAUDE.md, "Getting work into `main`"), except a change of only Markdown outside the app. Where `main` hasn't moved meanwhile, what passed is `main` now and goes live at once; where it was merged with newer work, CI tests `main` first. A run of `main` under way finishes, and of what waits for it only the newest is tested next, so users get what passed even while work comes faster than CI runs. When CI passes, it announces it (`main-passed`), and the workflow "Move live" moves the branch `live` forward to the tested commit: never back, never by force. It then announces `live-moved`, which any workflow that should follow a deploy listens for. Cloudflare Workers Builds deploys `live`, but only when the move changes a file its build watch paths cover. So untested code never deploys. Never push to `live` by hand.

The workflow "Release" listens for `live-moved` too. When a deployed file changed since the last release, it makes the next one on GitHub: a tag `v1.2.3` and notes that say in plain words what changed for the app's users, each change marked as new, changed or fixed. Claude writes them from the messages of the commits that changed a deployed file, so a commit's message says what its change means for them, and whether it fixes something that was broken. What it is told to write, and for whom, is in `game/infra/release/release-notes.md`: make that fit the app. The first two numbers come from the version in the app's `package.json`: raise it by hand for a bigger step.

## Settings as code

All Cloudflare settings live in two files in `game/`:

- `wrangler.jsonc` holds everything wrangler supports: the Worker, its domain, bindings, routes. Put a setting here whenever wrangler can hold it.
- `wrangler.builds.jsonc` holds only what wrangler can't: the Workers Builds trigger and its build watch paths.

`npm run deploy` applies both: `wrangler deploy`, then `infra/cloudflare` applies `wrangler.builds.jsonc`. Workers Builds runs it; there is no other command.

- Change Cloudflare only through these files, never in the dashboard or with one-off API calls.
- Never ask Michal for an API token, and don't add Cloudflare secrets to GitHub or route Cloudflare changes through GitHub Actions.

## From a Claude cloud session

- A session on the **looting-hell** cloud environment reaches the Cloudflare API directly: the environment adds the token to every request to `api.cloudflare.com`, so any placeholder works as `CLOUDFLARE_API_TOKEN`. If `api.cloudflare.com` is blocked, the session is on another environment: tell Michal it needs looting-hell.
- A session can't run `wrangler deploy`: the proxy's token breaks the asset upload, which carries its own. Get the change into `main` instead. To apply `wrangler.builds.jsonc` alone (for the first deploy, or when the trigger is broken so no build runs): `CLOUDFLARE_API_TOKEN=x NODE_USE_ENV_PROXY=1 node infra/cloudflare/main.ts` in `game/`. For another Worker in the repository, add its folder as the argument.
- A failed Workers Build can be re-run: `POST /accounts/{account_id}/builds/triggers/{trigger_uuid}/builds` with `{"branch":"live"}`.
- The build token named in `wrangler.builds.jsonc` needs the permission Account > Workers Builds Configuration > Edit; without it, applying the settings fails with "10000 Authentication error".

## Browser tests

`npm run e2e` runs Playwright against the app as Cloudflare runs it: `wrangler dev` serves the Worker and its assets.

- A run outside CI writes any missing screenshot baseline. Look at each new one before you commit it. CI never writes them, so a baseline that wasn't committed fails CI.
- Baselines made in one place are compared in another, so the app's text must use fonts that look the same everywhere: fonts the app ships itself, or the Liberation fonts that Playwright installs on Linux. Never rely on the system default (`sans-serif` is Inter in a cloud session and DejaVu in CI).
- In a cloud session Playwright's own browser isn't installed. Point it at the one that is: `CHROMIUM_PATH=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | head -1) npm run e2e`.
- In a cloud session, `wrangler dev` logs refused connections to `sparrow.cloudflare.com` and `workers.cloudflare.com`. They are wrangler's usage reports and update checks; ignore them.
