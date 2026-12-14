// Composition root of the git deploy setup: `npm run infra:git-deploy` in game/.
import { createFetchCloudflareApi } from "./cloudflareApi.ts";
import { connectGitDeploy } from "./connectGitDeploy.ts";
import { GIT_DEPLOY } from "./settings.ts";

const token = process.env.CLOUDFLARE_API_TOKEN;
if (!token) {
  console.error("Set CLOUDFLARE_API_TOKEN (any value where a proxy adds the real token).");
  process.exit(1);
}

const api = createFetchCloudflareApi((url, init) => fetch(url, init), token);
const result = await connectGitDeploy(api, GIT_DEPLOY, (line) => console.log(line));
console.log(JSON.stringify(result));
