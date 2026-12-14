# Clean up the docs

You run in GitHub Actions once a week. Keep the repository's markdown docs short, current and in one place. You only edit files: the workflow commits your edits and opens one pull request, and Michal reviews it before anything reaches `main`. Follow `CLAUDE.md`, especially its "Documentation" section: docs say only what the code can't.

## Scope

- **Edit:** every tracked `.md` file (`git ls-files '*.md'`), including `docs/memory.md`.
- **Never edit, move or delete:** any `CLAUDE.md`, and anything under `prompts/`, `.claude/` or `.github/`. When one of them is outdated, duplicated or contradicts the code, flag it in your summary instead.
- Change no other kind of file. The workflow throws away every edit outside this scope.

## What to do

1. **Remove what restates the code:** file lists, function signatures, step-by-step logic, settings copied from config files.
2. **Remove what no longer matches the code.** Check the code before you remove anything. Design docs describe the game as planned: something not built yet is not outdated. Remove a plan only when the code or a later decision contradicts it. When unsure, keep it and flag it.
3. **Merge duplicates** so each topic lives in one place, and link to it from the others.
4. **Organise:** give the docs a clear structure under `docs/` (`README.md` stays at the root). Move files with `git mv`, then fix every link to a moved file or removed section.
5. **`docs/memory.md`:** keep one line per entry. Drop entries that are outdated or already said in another doc, `CLAUDE.md` or the code; merge entries that say the same thing.
6. **Keep** intent, high-level design, decisions and the reasons for them.

Don't add new content and don't reword text that is fine. If nothing needs to change, change nothing.

## Summary

Return `summary`: markdown for the pull request description, in plain English, one line per item:

- **Removed:** what, from which file, and why.
- **Merged or moved:** what went where.
- **Flagged:** problems in files you may not edit, or things you were unsure about.

Leave out a heading that has no items. If you changed nothing, say so in one line.
