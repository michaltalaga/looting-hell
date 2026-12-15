# tAIverns: images and other AI-made assets

Images and other AI-made assets come from tAIverns, Michal's queue of AI jobs: a job (a quest) goes to one of Michal's GPU machines (a peon), which runs it with a model from the tAIvern's shelf and hands back its files (the loot). These rules come from the Copier template `michaltalaga/taiverns-app-template` (answers in `.copier-answers.taiverns.yml`). A generic improvement belongs there: change it in the template, then pull it in with `uvx copier update --answers-file .copier-answers.taiverns.yml`.

## Make an asset

Where `taiverns mcp` is connected as an MCP server, use its tools. Otherwise, as in a cloud session, run the same tools from the shell with the `taiverns` command, one call at a time:

- `taiverns mcp tools` lists the tools and the arguments each takes.
- `taiverns mcp call <tool> --args '<JSON object>'` runs one, prints its answer, and exits 1 when the answer is an error.

1. `taiverns mcp call list_models`: pick a model whose kinds include the job's kind, such as `image.generate` for an image from a prompt.
2. `taiverns mcp call describe_kinds --args '{"kinds": ["image.generate"]}'`: what the kind's input takes.
3. `taiverns mcp call run_job --args '{…}'`, with:
   - `kind`, `model`, and `input`; or `todos`, one for each variant, which one peon makes with the model loaded once;
   - `tags`: `["looting-hell", "<what it is for>"]`, since other agents post with the same key;
   - `folder`: a scratch folder outside the repository, such as `/tmp/taiverns-loot`; the loot goes into a folder named after the job's id there;
   - `waitSeconds`: long enough for the job to end, such as 600, with a shell timeout longer still. The job's files travel only while the command runs.
4. Look at every image. Copy the chosen one to where the project's rules say its assets go, named for what it shows, and commit it. Never commit the scratch folder.

Where the look is Michal's choice, make a few variants and show them before committing one.

A job still running when the command ends goes on: `get_job` with its id and the folder waits for it again and saves its loot, and `list_jobs` with the project's tag finds it from a new session.

## Setup

A cloud session on the "looting-hell" environment needs these in the environment's settings:

- **The key, as a network secret:** the tAIvern's server as the host, `Authorization` as the header with the prefix `Bearer`, and the quest giver key as the value. The key never goes in an environment variable or the repository.
- **`TAIVERNS_URL`, as an environment variable:** the connection string with `x` in place of the key, `https://x@<server>/pools/<tAIvern id>`. The proxy puts the real key in.
- **The store's hosts, allowed:** a cloud session lets only HTTPS out, so a job's files go through the tAIvern's store (a bucket, OneDrive or Google Drive). Its upload and download links must be reachable, such as `*.sharepoint.com` for OneDrive.
- **The `taiverns` command, installed by the setup script:**

  ```sh
  cd /tmp && curl -fsSL -O https://github.com/michaltalaga/taiverns/releases/latest/download/taiverns-linux-x64 -O https://github.com/michaltalaga/taiverns/releases/latest/download/SHA256SUMS && grep ' taiverns-linux-x64$' SHA256SUMS | sha256sum -c - && install -m 755 taiverns-linux-x64 /usr/local/bin/taiverns
  ```

When `taiverns` or `TAIVERNS_URL` is missing, or a call is refused (an unknown key, a blocked host), stop and tell Michal which part of this setup is missing. Don't make the asset another way.
