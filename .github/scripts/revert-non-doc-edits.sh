#!/usr/bin/env bash
# Used by docs-cleanup.yml after Claude's edits. Stages every change, then
# reverts each one the docs cleanup may not make: anything that is not a .md
# file, and the instruction files Claude may only flag (CLAUDE.md, prompts/,
# .claude/, .github/). Prints each reverted path.
set -euo pipefail

is_allowed() {
  case "$1" in
    CLAUDE.md | */CLAUDE.md | prompts/* | .claude/* | .github/*) return 1 ;;
    *.md) return 0 ;;
    *) return 1 ;;
  esac
}

revert() {
  if git cat-file -e "HEAD:$1" 2>/dev/null; then
    git checkout HEAD -- "$1"
  else
    git rm --cached --quiet -- "$1"
    rm -f -- "$1"
  fi
}

git add --all
git diff --cached --name-only --no-renames -z | while IFS= read -r -d '' path; do
  if ! is_allowed "$path"; then
    revert "$path"
    echo "$path"
  fi
done
