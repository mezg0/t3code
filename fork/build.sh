#!/bin/bash
# Builds the fork's web frontend into apps/web/dist, the folder Hermes's T3 Code (Nightly) loads
# through View → Use Custom Frontend. Run it from the main checkout (~/code/t3code) after landing
# a change on `brandon`; fork/update.sh runs it after each rebase.
#
#   1. Web typecheck and web unit tests (T3FORK_SKIP_TESTS=1 skips the tests for one run, for
#      when upstream's own Nightly fails them).
#   2. `vp build` into apps/web/dist.next, next to dist.
#   3. Swaps dist.next and dist in one atomic rename, then deletes the old build.
#
# The app watches dist and reloads the window as soon as its index.html changes, so dist only
# ever holds a complete build that passed the checks: a failed step leaves it untouched.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB="$REPO/apps/web"
DIST="$WEB/dist"
NEXT="$WEB/dist.next"
export PATH="$HOME/.local/share/vite-plus/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
# pnpm aborts on a modules purge prompt without a TTY.
export CI=true

# One build or update at a time. fork/update.sh takes the same lock and passes it down.
LOCK="$(git -C "$REPO" rev-parse --path-format=absolute --git-common-dir)/t3fork.lock"
if [[ "${T3FORK_LOCK_HELD:-}" != 1 ]]; then
  T3FORK_LOCK_HELD=1 exec /usr/bin/lockf -t 0 "$LOCK" /bin/bash "${BASH_SOURCE[0]}" "$@"
fi

log() { echo "[build $(date '+%H:%M:%S')] $*"; }

# Swaps two directories in one rename (macOS renamex_np with RENAME_SWAP), so dist never goes
# missing and the app never sees half of a build.
swap_dirs() {
  /usr/bin/python3 -I - "$1" "$2" <<'PY'
import ctypes, os, sys
libc = ctypes.CDLL(None, use_errno=True)
RENAME_SWAP = 0x2
if libc.renamex_np(os.fsencode(sys.argv[1]), os.fsencode(sys.argv[2]), RENAME_SWAP) != 0:
    err = ctypes.get_errno()
    sys.exit(f"renamex_np: {os.strerror(err)}")
PY
}

cleanup() { rm -rf "$NEXT"; }
trap cleanup EXIT

cd "$REPO"
commit="$(git rev-parse --short HEAD)"
branch="$(git branch --show-current)"
base="$(git describe --tags --abbrev=0 --match 'v*' HEAD 2>/dev/null || echo unknown)"
dirty=""
if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then dirty="-dirty"; fi
[[ "$branch" == brandon ]] || log "Note: building ${branch:-a detached HEAD}, not brandon"
[[ -z "$dirty" ]] || log "Note: building uncommitted changes"
log "Building $commit$dirty on $base"

log "Web typecheck"
# Types only: upstream's lint rules aren't part of the fork's bar.
(cd "$REPO" && vp exec effect-tsgo vp check --no-fmt --no-lint apps/web)

if [[ "${T3FORK_SKIP_TESTS:-}" == 1 ]]; then
  log "Web unit tests skipped (T3FORK_SKIP_TESTS=1)"
else
  log "Web unit tests"
  (cd "$WEB" && vp test run --passWithNoTests --project unit)
fi

log "Web build"
rm -rf "$NEXT"
(cd "$WEB" && vp build --outDir dist.next --emptyOutDir)
[[ -f "$NEXT/index.html" ]] || { log "The build produced no index.html"; exit 1; }
printf '{"base":"%s","commit":"%s%s","branch":"%s","builtAt":"%s"}\n' \
  "$base" "$commit" "$dirty" "$branch" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"$NEXT/.t3fork-build"

if [[ -d "$DIST" ]]; then
  swap_dirs "$NEXT" "$DIST" # dist.next now holds the old build; the trap deletes it.
else
  mv "$NEXT" "$DIST"
fi
log "Installed $commit$dirty on $base in $DIST"
