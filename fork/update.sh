#!/bin/bash
# Moves the fork to the version of T3 Code (Nightly) installed on Hermes. Run it after updating
# with the sidebar's Update button:
#
#   ~/code/t3code/fork/update.sh
#
# If the app's version doesn't match the tag `brandon` is based on, it rebases `brandon` onto the
# new tag, runs `vp i` and fork/build.sh, then force-pushes `brandon`. If they already match, it
# says so and does nothing. On a rebase conflict or a failed check it puts `brandon` back where it
# was, leaves the current build in apps/web/dist alone and says what failed.
#
# For testing in another clone, T3FORK_APP=<some .app> reads the version from there.
set -euo pipefail

REPO="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
APP="${T3FORK_APP:-/Applications/T3 Code (Nightly).app}"
export PATH="$HOME/.local/share/vite-plus/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export CI=true

# One build or update at a time, shared with fork/build.sh.
LOCK="$(git -C "$REPO" rev-parse --path-format=absolute --git-common-dir)/t3fork.lock"
if [[ "${T3FORK_LOCK_HELD:-}" != 1 ]]; then
  T3FORK_LOCK_HELD=1 exec /usr/bin/lockf -t 0 "$LOCK" /bin/bash "$REPO/fork/update.sh" "$@"
fi

log() { echo "[update $(date '+%H:%M:%S')] $*"; }
fail() {
  log "FAILED: $1"
  log "brandon and the current build are unchanged. Ask an agent to fix it" \
    "(fork/README.md, \"When an update fails\")."
  exit 1
}

cd "$REPO"
version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Contents/Info.plist" 2>/dev/null || true)"
[[ -n "$version" ]] || fail "can't read the version of $APP"
tag="v$version"
base="$(git describe --tags --abbrev=0 --match 'v*' brandon 2>/dev/null || true)"
if [[ "$base" == "$tag" ]]; then
  log "Already on $tag. Nothing to do."
  exit 0
fi

log "The app is on $version; the fork is on ${base:-an unknown tag}."
[[ -n "$base" ]] || fail "can't find the tag brandon is based on"
[[ "$(git branch --show-current)" == brandon ]] || fail "~/code/t3code is not on brandon"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || fail "~/code/t3code has uncommitted changes"

head="$(git rev-parse brandon)"
git fetch --quiet origin brandon || fail "can't fetch origin"
lease="$(git rev-parse origin/brandon)"
git merge-base --is-ancestor "$lease" brandon ||
  fail "origin/brandon has commits that aren't in the local brandon"
git fetch --quiet --no-tags upstream "refs/tags/$tag:refs/tags/$tag" || fail "upstream has no tag $tag"

log "Rebasing brandon from $base onto $tag"
if ! git rebase --onto "$tag" "$base" brandon; then
  git rebase --abort || true
  fail "the rebase onto $tag conflicts"
fi

# Back to the old stack, with dependencies to match. dist was never touched.
restore() {
  git reset --quiet --hard "$head"
  vp i >/dev/null 2>&1 || log "vp i failed while restoring the old stack; run it by hand"
}

log "vp i"
vp i || { restore; fail "vp i failed on $tag"; }
"$REPO/fork/build.sh" || { restore; fail "the checks or build failed on $tag"; }

log "Pushing brandon"
if ! git push --force-with-lease="brandon:$lease" origin brandon; then
  log "The fork is rebuilt on $tag, but pushing brandon failed. Run:"
  log "  git -C ~/code/t3code push --force-with-lease origin brandon"
  exit 1
fi
log "Done: the fork is on $tag."
