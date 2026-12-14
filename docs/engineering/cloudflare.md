# Cloudflare access

All Cloudflare settings live in two files side by side in `game/`:

- `wrangler.jsonc` holds everything wrangler supports. Put every setting here when wrangler can hold it.
- `wrangler.builds.jsonc` holds only what wrangler can't, such as the Workers Builds trigger and its build watch paths.

`npm run deploy` applies both: it runs `wrangler deploy`, then applies `wrangler.builds.jsonc`. Cloudflare Workers Builds runs it whenever the branch `live` moves and the move changes the game, so merging a settings change applies it once the tests pass. There is no separate command.

Only CI moves `live`: after a push to `main` passes every test, it fast-forwards `live` to that commit, never by force. So untested code never deploys. Never push to `live` by hand.

- Change Cloudflare only through these files, never by clicking in the dashboard or with one-off API calls.
- Don't ask Michal for an API token, and don't add Cloudflare secrets to GitHub or route Cloudflare changes through GitHub Actions.
- A Claude cloud session on the **looting-hell** cloud environment can reach the Cloudflare API directly, for example to check that a change took effect. The environment adds the token to every request to `api.cloudflare.com`, so any placeholder works as `CLOUDFLARE_API_TOKEN`. If `api.cloudflare.com` is blocked, the session is on another environment. Tell Michal it needs the looting-hell environment.
- A cloud session can't run `wrangler deploy` (its asset upload fails behind the proxy). If the trigger is broken so no build runs, apply `wrangler.builds.jsonc` alone with `CLOUDFLARE_API_TOKEN=x NODE_USE_ENV_PROXY=1 node infra/gitDeploy/main.ts` in `game/`.
