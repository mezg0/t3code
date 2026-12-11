import { canSnooze } from "@t3tools/client-runtime/state/thread-settled";
import type { AnyRouter } from "@tanstack/react-router";

import { isCommandPaletteOpen, openCommandPalette } from "../commandPaletteBus";
import { isAppModalPage } from "../components/sidebar/mainAppLocation";
import { registerCommands } from "../shortcuts/dispatcher";
import { readThreadShell } from "../state/entities";
import { resolveThreadRouteTarget } from "../threadRoutes";

/** The palette view the shortcut opens: the open thread's Snooze submenu. */
export const THREAD_SNOOZE_GROUP = "thread-action:snooze";

function hasTypedText(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.value.length > 0;
  }
  return target instanceof HTMLElement && target.isContentEditable
    ? (target.textContent ?? "").trim().length > 0
    : false;
}

/**
 * Cmd-Shift-Z opens the snooze presets for the open thread. The server only accepts known
 * keybinding commands, so this key is fixed. It runs in the capture phase, ahead of the
 * composer, and leaves the key to redo while a field holds text.
 */
export function installSnoozeShortcut(router: AnyRouter): () => void {
  return registerCommands(
    {},
    {
      capture: true,
      when: () =>
        router.state.matches.some((match) => match.routeId === "/_chat") &&
        !router.state.matches.some((match) => isAppModalPage(match.pathname)) &&
        !isCommandPaletteOpen(),
      onKeyDown: (event) => {
        if (
          event.code !== "KeyZ" ||
          !event.shiftKey ||
          event.altKey ||
          !(event.metaKey || event.ctrlKey) ||
          hasTypedText(event.target)
        ) {
          return false;
        }
        const target = resolveThreadRouteTarget(router.state.matches.at(-1)?.params ?? {});
        const shell = target?.kind === "server" ? readThreadShell(target.threadRef) : null;
        if (!shell || !canSnooze(shell, { now: new Date().toISOString() })) return false;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) openCommandPalette({ open: "thread-snooze" });
      },
    },
  );
}
