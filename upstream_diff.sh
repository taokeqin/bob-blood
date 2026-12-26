#!/usr/bin/env bash
# List upstream Rattle changes since the recorded baseline (or a given commit) for manual porting.
# Usage: ./upstream_diff.sh [BASE_REF] [TIP_REF]
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
base=${1:-$(cat "$root/UPSTREAM")}
tip=${2:-upstream/main}
# A history-cleaned checkout does not contain upstream commits: fetch upstream main (and its
# ancestors, including the baseline) on demand.
if ! git -C "$root" rev-parse --verify "$tip" >/dev/null 2>&1; then
    git -C "$root" fetch --no-tags https://github.com/Bndrwe/bob.git main:"$tip" >/dev/null 2>&1 || true
fi
if ! git -C "$root" cat-file -e "$base^{commit}" 2>/dev/null; then
    git -C "$root" fetch --no-tags https://github.com/Bndrwe/bob.git "$base" >/dev/null 2>&1 || true
fi
echo "upstream Rattle changes $base..$tip:"
git -C "$root" diff --stat "$base..$tip" -- src kernel
echo
git -C "$root" diff -U0 "$base..$tip" -- src kernel |
  grep -E '^(diff --git|@@|[+-]\s*(pub )?(const )?fn |[+-]\s*(pub )?(struct|enum|const|type) )' || true
