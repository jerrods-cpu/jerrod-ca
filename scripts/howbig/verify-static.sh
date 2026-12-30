#!/usr/bin/env bash
# Read-only HTTPS check of the exact files in this release.
set -euo pipefail
cd -- "$(dirname -- "$0")"
base=https://jerrod.ca/howbig
bundle=www
# In the Astro checkout this script lives in scripts/howbig/.
if [[ ! -d "$bundle" ]]; then bundle=../../public/howbig; fi
work=$(mktemp -d)
trap 'rm -r -- "$work"' EXIT
fetch() {
  curl --proto '=https' --proto-redir '=https' --max-time 30 --fail --show-error --silent "$@"
}
canonical=$(fetch --location --max-redirs 3 -o "$work/slash" -w '%{url_effective}' "$base")
[[ "$canonical" == "$base/" ]] || { printf "Expected %s/ but reached %s\n" "$base" "$canonical"; exit 1; }
grep -q 'name="robots" content="noindex, nofollow' "$work/slash"
cmp "$bundle/index.html" "$work/slash"
while read -r expected name; do
  asset="${name#www/}"
  url="$base/$asset"
  if [[ "$asset" == index.html ]]; then url="$base/"; fi
  fetch --dump-header "$work/headers" "$url" -o "$work/item"
  grep -iq '^x-robots-tag: noindex, nofollow, noarchive, nosnippet, noimageindex[[:space:]]*$' "$work/headers" || {
    printf 'Missing robots directive at %s\n' "$url" >&2
    exit 1
  }
  cmp "$bundle/$asset" "$work/item"
  printf '%s  %s\n' "$expected" "$work/item" | sha256sum --check --quiet
done < www.sha256
printf '%s\n' 'Verified redirect, HTML noindex, robots headers and all release checksums.'
