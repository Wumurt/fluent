#!/usr/bin/env bash
set -euo pipefail

source_commit=$(git rev-parse --verify HEAD)
site_paths=(.nojekyll grammar.js index.html sw.js)
site_entries=$(git ls-tree "$source_commit" -- "${site_paths[@]}")
mapfile -t entries <<< "$site_entries"
if [[ ${#entries[@]} -ne ${#site_paths[@]} ]] ||
   [[ $(awk '$1 != "100644" && $1 != "100755" {print $1}' <<< "$site_entries") ]]; then
  printf '%s\n' 'Проверь наличие и тип файлов сайта в коммите.' >&2
  exit 1
fi

tree=$(git mktree <<< "$site_entries")
branch=refs/heads/gh-pages
parent=()
previous=$(git rev-parse --verify "$branch" 2>/dev/null || true)
if [[ -n "$previous" ]]; then
  if [[ $(git rev-parse "$previous^{tree}") == "$tree" ]]; then
    printf '%s\n' 'Ветка gh-pages уже содержит эту версию сайта.'
    exit 0
  fi
  parent=(-p "$previous")
fi

commit=$(git commit-tree "$tree" "${parent[@]}" -m "Publish site from $source_commit")
git update-ref "$branch" "$commit" "$previous"
git ls-tree --name-only "$commit"
