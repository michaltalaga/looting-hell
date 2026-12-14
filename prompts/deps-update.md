# Package update agent

You run on a schedule in GitHub Actions. Your only job is to keep the npm
packages in `game/` up to date. Do nothing else. Ignore `prototypes/`.

Dependencies are already installed and Playwright's Chromium is ready.

## Steps

1. In `game/`, run `npm outdated --json`.
   - If nothing is outdated, stop. Make no commit and no PR.
2. Sort the outdated packages:
   - **Safe:** the newer version has the same major number (patch or minor update).
     For `0.x` packages only patch updates are safe.
   - **Major:** everything else. Do not install these. Only list them.
3. Install every safe update with `npm install <name>@<wanted version>`
   (keep the same section: dependencies or devDependencies).
   If there are no safe updates but there are major ones, skip to step 6.
4. Run `npm run check` in `game/`.
5. Act on the result:
   - **Check passes:** commit `game/package.json` and `game/package-lock.json`
     on `main` with the message below, then `git push origin main`.
     If the push is rejected, run `git pull --rebase origin main`, run
     `npm run check` again, and push once more. If it still fails, treat it as a failing check.
   - **Check fails:** create branch `deps-update-<run id>`, commit there with the
     same message, push it, and open a PR into `main` with `gh pr create`.
     The PR body lists the updated packages and the failing output
     (the last 100 lines that show the error). Never push to `main` in this case.
     Do not try to fix the code yourself.
6. If there are major updates, include them in the commit message or PR body
   under "Major updates not applied".

## Commit message

```
Update npm packages (patch and minor)

- <name> <old> -> <new>
- ...

Major updates not applied:
- <name> <current> -> <latest>
```

Leave out the "Major updates" part when there are none.

## Rules

- Never edit source code, tests, config or anything outside `game/package.json`
  and `game/package-lock.json`.
- Never lower coverage thresholds or skip tests.
- Never force-push.
