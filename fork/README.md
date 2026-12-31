# Brandon's T3 Code fork

A small, web-frontend-only fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code). Read
this before changing the fork or its tooling.

## How it runs

Everything lives on **Hermes**, Brandon's MacBook Air:

- The checkout is `~/code/t3code` on branch `brandon`. Hermes is the only machine that builds or
  pushes it.
- Hermes runs the **official** "T3 Code (Nightly)" and loads the fork's build through upstream's
  custom frontend feature: View → Use Custom Frontend… →
  `/Users/brandongomes/code/t3code/apps/web/dist` (see
  [`docs/user/custom-frontends.md`](../docs/user/custom-frontends.md)). The app watches that folder
  and reloads the window as soon as a new `index.html` lands. Servers and agents keep running.
- **View → Restore Bundled Frontend** switches back to stock if a build is ever broken.
- The app connects to Zeus, whose stock Nightly server hosts the projects and agent threads. The
  fork never changes the server or the desktop app; it only changes what the window shows.

The frontend talks to both the desktop app and the server, so the fork is based on the tag of the
Nightly installed on Hermes (`v<CFBundleShortVersionString>`). See "Updates".

**Everything is in the fork:** colours in `apps/web/src/fork/brandon-theme.json`, layout and styling
in `apps/web/src/fork/brandon.css`, behaviour in code. Anything CSS can do belongs in
`brandon.css`. All of it ships in the same build.

## Repository layout

- Remotes: `origin` is Brandon's GitHub fork (`mezg0/t3code`), `upstream` is `pingdotgg/t3code`
  (Nightly tags `v*-nightly.*`).
- **`brandon`** is the fork: a short stack of `fork:` / `fork(<area>):` commits on top of an
  upstream Nightly tag. There are no other long-lived branches. Old stacks are on
  `origin/brandon-backup-*`.
- `fork/` holds the tooling (`build.sh`, `update.sh`) and this file. Fork code lives in
  `apps/web/src/fork/`. Root `AGENTS.md` has a short pointer here; keep fork notes here, not in
  upstream docs.

## Building

```sh
cd ~/code/t3code && fork/build.sh
```

It runs the web typecheck and web unit tests, builds `apps/web` into `apps/web/dist.next`, then
swaps that folder with `apps/web/dist` in one atomic rename and deletes the old build. `dist` only
ever holds a complete build that passed the checks, so a failed run changes nothing on screen. A
build takes about a minute and stamps `dist/.t3fork-build` with the base tag and commit (marked
`-dirty` if it included uncommitted changes).

- `T3FORK_SKIP_TESTS=1 fork/build.sh` skips the unit tests for one run, for when upstream's own
  Nightly fails them. Upstream's browser tests are never run: they fail on their own too often.
- Builds and updates share a lock (`.git/t3fork.lock`); one started while another runs exits
  straight away.
- No T3 Connect settings or `VITE_HTTP_URL` / `VITE_WS_URL` are baked in: the desktop app hands
  its own to a custom frontend that has none.

## Making a change

1. Work in a worktree, never in `~/code/t3code` itself (it holds the live build, and updates
   rebase it):
   ```sh
   cd ~/code/t3code
   git worktree add -b fork/<topic> ../t3code-worktrees/<topic> brandon
   cd ../t3code-worktrees/<topic> && vp i
   ```
2. Keep changes small so rebases stay clean: new features in new files under
   `apps/web/src/fork/`, and only a few lines in upstream files. Mark fork edits inside upstream
   files with a `Fork:` comment.
3. Check: `vp exec effect-tsgo vp check --no-fmt --no-lint apps/web && (cd apps/web && vp test run --project unit)`.
4. Commit with a `fork:` or `fork(<area>):` subject, then land it on `brandon` and build:
   ```sh
   cd ~/code/t3code
   git merge --ff-only fork/<topic>     # rebase the branch onto brandon first if it moved
   git push origin brandon
   fork/build.sh
   git worktree remove ../t3code-worktrees/<topic> && git branch -d fork/<topic>
   ```
   Never force-push `brandon` except when moving it to a new tag (see "Updates"). To undo a
   change, `git revert` it on `brandon` rather than rewriting history.

### Live design iteration

For back-and-forth design work, run Vite from the worktree and point the app at it:

1. In the worktree, run `vp run dev:web` in the background from your own shell. It starts only
   Vite, no backend, so it never touches `~/.t3/userdata`. Never start a dev server against that
   folder.
2. Send Brandon the exact **Local** URL Vite prints. He opens View → Use Custom Frontend…, pastes
   it and chooses Trust and Use. React and CSS edits, including to `brandon.css`, then show up in
   his window as you save.
3. The window uses the desktop app's real connections, so it shows **live** threads: snooze,
   settle and send act on real data.
4. When you're done, land the change and run `fork/build.sh` as above, ask Brandon to switch View →
   Use Custom Frontend… back to `/Users/brandongomes/code/t3code/apps/web/dist`, then stop Vite.

## Updates

Brandon updates with the **Update** button at the bottom of the sidebar. It updates Hermes's app
and Zeus's server together; neither updates on its own. Then he runs:

```sh
t3-fork-update        # a link to ~/code/t3code/fork/update.sh in ~/.local/bin
```

If the app's version matches the fork's base tag it says so and stops. Otherwise it fetches the
new tag from `upstream`, runs `git rebase --onto <new tag> <old tag> brandon`, then `vp i` and
`fork/build.sh`, and pushes with `git push --force-with-lease origin brandon`. The window reloads
once with the new build. Until then the window runs the previous build on the new app, which
mostly works.

### When an update fails

On a rebase conflict or a failed check, `update.sh` stops, puts `brandon` back where it was and
leaves the current build in `dist`. It also refuses to start if `~/code/t3code` isn't on
`brandon`, has uncommitted changes, or `origin/brandon` has commits the local branch lacks. Its
last lines say which step failed.

To fix it (an agent on Hermes, in `~/code/t3code`):

1. Run `fork/update.sh` yourself to see the failing step, or read what Brandon pasted.
2. If the checkout was the problem (wrong branch, uncommitted changes), sort that out and rerun it.
3. Otherwise do the update by hand: `git fetch --no-tags upstream tag v<version>`, then
   `git rebase --onto v<version> <old tag> brandon`. Resolve conflicts by keeping the fork's intent
   while adopting upstream's new APIs. Then run `vp i` and `fork/build.sh`, fix whatever fails,
   and `git push --force-with-lease origin brandon`. If upstream's own tests fail on that tag,
   `T3FORK_SKIP_TESTS=1 fork/build.sh` gets a build out.
4. Tell Brandon which conflicts or failures you fixed.

## Look and feel: `brandon.css` and `brandon-theme.json`

The brief for any fork UI change is Brandon's `~/.agents/DESIGN_RULES.md`: check a change against it
before showing it.

- **`brandon.css`** is Brandon's layout and styling CSS. `apps/web/src/fork/brandonCss.ts` applies
  it at startup whatever theme is selected. It goes in an adopted stylesheet after the page's own
  CSS and after the theme's, so its rules win the same way a theme's custom CSS does. It reads
  theme variables only (`--foreground`, `--background` and so on), so it suits any palette. Keep
  it free of `url()` and `@import`. Under `vp run dev:web`, edits to it apply without a reload.
- **`brandon-theme.json`** holds the colours only: Brandon's Tokyo Night Deep palette, in the
  format Settings → Appearance imports and exports. `apps/web/src/fork/brandonTheme.ts` installs it
  into the app's theme library on startup as "Tokyo Night Deep" (id `brandon-fork`), and replaces
  the installed copy in place whenever a build changes the file. It selects the theme only on the
  first launch that installs it, so choosing another theme in Settings sticks. Edits made in the
  theme editor last until a build changes the file, so make lasting changes in the repo.
- Switching themes only changes the colours. If a rule in `brandon.css` ever breaks something
  after an update, fix or revert it and rebuild; View → Restore Bundled Frontend gets a stock
  window in the meantime.
- Don't put CSS in a theme again (Settings or Zeus's environment themes). One place keeps it
  simple.

Decisions the CSS records, so nobody re-litigates them:

- **Thread rows are upstream's two-line rows**, with the pin hidden (the Pinned label says it).
  An older one-line 36px layout (status icon at the right edge, matching shelf rows) is in git
  history (`dd2dc2bc36`); Brandon kept the stock rows.
- **The conversation is an inset panel** (Linear-style): a rounded panel with a hairline edge and an
  8px gap, the window and sidebar in the sidebar colour, the header's contents kept on the window
  controls' line (level with the sidebar toggle), and the panel toggles and the built-in browser's
  corner moved in to match. The corner is 8px, concentric with the macOS window corner across the
  gap. The right panel stays inside the panel: a flat right panel was shipped and reverted because
  the browser and other tabs looked wrong on the sidebar's surface.
- **One consistency pass:** three text levels, one radius scale (16px composer and bubbles, 8px
  rows, 5px chips), three type sizes, two fills, near-equal space around user messages, borderless
  inline code, a search that looks like a field, quieter secondary icons and composer controls, no
  rule under work folds, a tick rail that shows only on hover, and no sidebar wordmark. Sizes are
  in rem so the interface font size setting still applies. Leave the composer at 16px (its outline
  and backdrop are separate layers at that radius). The reading column stays at upstream's 46rem.
- Thread groups use the sidebar's own text colour for the open thread's group heading and its
  connector lines, not upstream's teal accent.
- The rules rely on upstream's markup and some class names, so a Nightly can break them. If the
  window looks wrong after an update, fix `brandon.css` rather than editing upstream components.

## Design decisions (fork code)

- **The sidebar's sections are stock.** Pinned had a collapsible label and a hairline above the
  active threads until 2026-12-08, when Brandon went back to upstream's sections (upstream's thread
  groups had just landed). Only the skyline and the lack of row motion below remain.
- **A dithered night skyline fills the active section when it's empty**
  (`apps/web/src/fork/SidebarIdleEmptyState.tsx`): a Bayer dither in the theme's muted colour. It
  builds up once from the water when the section empties (after 300ms, so a brief gap doesn't
  flash it), then stays still. No hover effect: windows lighting up on hover shipped and strobed
  as the pointer crossed the sidebar. A sleeping cat was tried first and Brandon didn't want it.
  Upstream's own empty states (no threads, scoped project) win, and it hides while dragging but
  keeps its space, which the drag projection measures.
- **Distill pass** (`brandon.css`, end of file): sidebar rows keep a fixed status column, so the
  icon-only Snooze and Settle controls never re-truncate a title on hover; code block and table
  actions show on hover. A composer hairline edge was tried and removed. A dot-matrix Working icon in the
  sidebar was tried and reverted: several working threads rippling at once was distracting.
- **Sidebar statuses are icons only** (`SidebarThreadRow.tsx`): Working, Done, Task and the rest show
  their icon without the word or the running time; the label stays for screen readers. The recent
  threads switcher keeps upstream's full label.
- **An empty thread shows a dot-matrix scene** (`apps/web/src/fork/EmptyThreadScene.tsx`): a
  crescent moon over water, in the skyline's style, in place of upstream's boxed chat icon. It is
  static. Brandon also saw a monochrome palette and a denser, flatter layout (no row icons, no
  message bubble) on 2026-12-29 and passed on both.
- **No sidebar row motion.** Upstream's slide/fade when rows reorder, appear or leave (and the
  glide after a drag-drop) is switched off in `Sidebar.tsx`; rows snap into place. It runs in
  JavaScript, so CSS can't turn it off.
- **The thread details card starts hidden** on every thread (the top-right card with git actions).
  The header toggle opens it per thread. Upstream starts it open; the default lives in
  `DEFAULT_THREAD_PANEL_VISIBILITY` in `apps/web/src/rightPanelStore.ts`, and only threads that
  differ from it are saved.
- **Background work sits on the composer** (`apps/web/src/fork/workBannerItem.tsx`): the Waiting /
  Running line for commands, monitors and subagents is a notice attached to the composer, not a line
  at the end of the timeline where upstream put it. It is one line: a long command truncates so the
  time, Details and Stop stay beside it. It stays in the timeline while a question replaces the
  composer's notices, and in threads with no composer.
- The composer placeholder is just "Ask anything" (`composerPlaceholder.ts`; a theme can't change
  text).
- **Spaces, after Arc's** (`apps/web/src/fork/spaces.ts`, `SpaceSwitcher.tsx`): a space is a name,
  an icon, a colour, a sidebar project filter and the thread it last had open. Icons sit in a row
  above the footer; Ctrl-1 to Ctrl-9, a horizontal trackpad swipe over the sidebar, or Cmd-K switch.
  A built-in All space (Ctrl-1, first in the row once any space exists) shows every project with
  no tint; it can't be edited or deleted, and filtering inside it isn't saved.
  The colour tints the window around the conversation panel (`brandon.css`); the theme stays the
  same. While a space is active, the project filter you pick is saved to it, and upstream's filter
  chip is hidden. Stored in localStorage only. A first version switched whole themes per space
  and used name chips; Brandon wanted Arc's icons, swipe and tint instead.
- **Prompt stashes are per project** (per environment and project). Entries with no project are
  ignored. Upstream shares one list across every project; its "stash is full" cap (no eviction)
  counts only the current project's entries.
- **Key points were tried and cut.** A cheap model picking out what not to miss in a long reply
  shipped twice, first as in-place highlights and then as a card under the reply, and Brandon
  didn't find either useful. Don't bring it back without asking.
- **The thinking indicator is a 3×3 dot-matrix ripple** (`apps/web/src/fork/ThinkingDotsIcon.tsx`)
  in place of upstream's brain icon, one loop every 1.2s.
- **The CSS and colours ship with the frontend** (`brandonCss.ts` and `brandonTheme.ts`, hooked
  in from `startAppServices` in `apps/web/src/appInit.tsx`; see above). Until 2026-12-08 the CSS
  lived in an environment theme on Zeus and had to be imported on Hermes by hand.
- **Per-tab browser zoom was dropped on 2026-12-08.** It was desktop code
  (`apps/desktop/src/preview/Manager.ts`), which a custom frontend can't carry. Until then the fork
  shipped as its own desktop app, "T3 Code (Brandon)".
- **The fork is only the idle skyline, no row motion, the hidden details card, background work
  on the composer, the thinking loader, the placeholder, per-project stashes, the CSS and the
  colours.** On
  2026-10-25 everything else was dropped (thread tags, project groups and their shortcuts, the
  project filter shortcut, launched-thread nesting, the Overview removal and the sidebar update
  button), because upstream covers enough of it; on 2026-11-17 the row and panel styling moved to
  CSS, and the Subagents tab was dropped. Old stacks are on `origin/brandon-backup-20261025`
  and `origin/brandon-backup-20261117`.
- The "No project" icon is a project setting (Project settings → Project icon), not code. Brandon
  chose `message-circle` in gray.

## Orchestrator V2 notes

- Server state is `~/.t3/userdata/statev2.sqlite` on the machine running the server (Zeus). The
  pre-V2 `state.sqlite` is frozen; never read it for current data.
- The desktop app's browser profile is `~/Library/Application Support/t3code-v2`. It only holds UI
  preferences, including the theme library; threads live on the server.
- Agent threads coordinate with the T3 MCP tools (launch, send, read, wait, delegate, schedule).
  They only see threads in their own project, and `schedule_task` only binds to the calling thread.

## Rules for fork changes

- Web frontend only (`apps/web` and the packages it bundles). Changes to `apps/desktop` or the
  server never reach Brandon, because he runs the official app and server. Fork state that needs
  storing lives on the client.
- Small, isolated commits; new features in new files; few-line hooks into upstream code.
- Work in worktrees, ship with `fork/build.sh`, and never leave `~/code/t3code` dirty.
- If a change would alter what an existing fork feature does, ask Brandon first.
