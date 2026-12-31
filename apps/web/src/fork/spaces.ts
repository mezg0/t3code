// Fork: spaces, after Arc's. A space is a name, an icon, a colour that tints the window, a sidebar
// project filter, and the thread it last had open. While a space is active, changing the project
// filter changes that space, so there is no separate editor for it. Spaces live in this browser's
// localStorage; the server never sees them.
import type { AnyRouter } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";

import { isAppModalPage } from "../components/sidebar/mainAppLocation";
import { isMacPlatform } from "../lib/utils";
import { registerCommands } from "../shortcuts/dispatcher";
import { useUiStateStore } from "../uiStateStore";

export const SPACE_COLORS = [
  "oklch(0.72 0.13 264)",
  "oklch(0.72 0.14 300)",
  "oklch(0.74 0.14 350)",
  "oklch(0.70 0.16 25)",
  "oklch(0.77 0.13 60)",
  "oklch(0.84 0.13 95)",
  "oklch(0.76 0.14 150)",
  "oklch(0.76 0.10 200)",
] as const;

export const SPACE_ICONS = [
  "circle",
  "house",
  "briefcase",
  "scale",
  "code",
  "rocket",
  "flask",
  "book",
  "music",
  "heart",
  "star",
  "zap",
  "coffee",
  "gamepad",
  "palette",
  "globe",
  "leaf",
  "moon",
] as const;

export type SpaceIcon = (typeof SPACE_ICONS)[number];

export interface Space {
  readonly id: string;
  readonly name: string;
  readonly icon: SpaceIcon;
  readonly color: string;
  readonly projectKeys: readonly string[];
  readonly lastHref: string | null;
}

/** `activeId` null is the built-in All space: every project, no tint. */
export interface SpacesState {
  readonly spaces: readonly Space[];
  readonly activeId: string | null;
  readonly allLastHref: string | null;
}

const STORAGE_KEY = "t3code:fork:spaces:v2";
const EMPTY: SpacesState = { spaces: [], activeId: null, allLastHref: null };

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isSpaceIcon(value: unknown): value is SpaceIcon {
  return SPACE_ICONS.some((icon) => icon === value);
}

export function decodeSpacesState(raw: string | null): SpacesState {
  if (raw === null) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return EMPTY;
    const record = parsed as Record<string, unknown>;
    const spaces = Array.isArray(record.spaces)
      ? record.spaces.flatMap((item): Space[] => {
          if (typeof item !== "object" || item === null) return [];
          const space = item as Record<string, unknown>;
          if (typeof space.id !== "string" || typeof space.name !== "string") return [];
          return [
            {
              id: space.id,
              name: space.name,
              icon: isSpaceIcon(space.icon) ? space.icon : "circle",
              color: typeof space.color === "string" ? space.color : SPACE_COLORS[0],
              projectKeys: isStringArray(space.projectKeys) ? space.projectKeys : [],
              lastHref: typeof space.lastHref === "string" ? space.lastHref : null,
            },
          ];
        })
      : [];
    const activeId =
      typeof record.activeId === "string" && spaces.some((space) => space.id === record.activeId)
        ? record.activeId
        : null;
    const allLastHref = typeof record.allLastHref === "string" ? record.allLastHref : null;
    return { spaces, activeId, allLastHref };
  } catch {
    return EMPTY;
  }
}

let state: SpacesState | null = null;
const listeners = new Set<() => void>();

function read(): SpacesState {
  if (state !== null) return state;
  try {
    state = decodeSpacesState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    state = EMPTY;
  }
  return state;
}

function write(next: SpacesState): void {
  if (next === state) return;
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSpacesState(): SpacesState {
  return typeof window === "undefined" ? EMPTY : read();
}

export function useSpaces(): SpacesState {
  return useSyncExternalStore(subscribe, getSpacesState, () => EMPTY);
}

function updateSpace(id: string | null, change: (space: Space) => Space): void {
  const current = read();
  if (id === null) return;
  let changed = false;
  const spaces = current.spaces.map((space) => {
    if (space.id !== id) return space;
    const next = change(space);
    changed ||= next !== space;
    return next;
  });
  if (changed) write({ ...current, spaces });
}

function sameKeys(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

/** Called when the user changes the sidebar's project filter (not when a route reveal widens it). */
export function recordSpaceProjectScope(projectKeys: readonly string[]): void {
  updateSpace(read().activeId, (space) =>
    sameKeys(space.projectKeys, projectKeys) ? space : { ...space, projectKeys: [...projectKeys] },
  );
}

let navigate: ((href: string) => void) | null = null;

function slideSidebar(direction: 1 | -1): void {
  const content = document.querySelector<HTMLElement>(
    '[data-slot="sidebar"] [data-slot="sidebar-content"]',
  );
  if (!content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  content.animate(
    [
      { transform: `translateX(${direction * 24}px)`, opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  );
}

/** All first, then the user's spaces: the order of the icon row, the shortcuts and swipes. */
function spaceOrder({ spaces }: SpacesState): (string | null)[] {
  return [null, ...spaces.map((space) => space.id)];
}

/** Switches to a space, or to All with `null`. */
export function switchSpace(id: string | null): void {
  const current = read();
  if (current.activeId === id) return;
  const order = spaceOrder(current);
  const to = order.indexOf(id);
  if (to === -1) return;
  const from = order.indexOf(current.activeId);
  const target = current.spaces.find((space) => space.id === id);
  write({ ...current, activeId: id });
  useUiStateStore.getState().setSidebarProjectScopeKeys(target?.projectKeys ?? []);
  const href = target ? target.lastHref : current.allLastHref;
  if (href !== null) navigate?.(href);
  slideSidebar(to > from ? 1 : -1);
}

export function switchSpaceByIndex(index: number): boolean {
  const current = read();
  if (current.spaces.length === 0 || index >= current.spaces.length + 1) return false;
  switchSpace(spaceOrder(current)[index] ?? null);
  return true;
}

function switchSpaceBy(step: 1 | -1): void {
  const current = read();
  if (current.spaces.length === 0) return;
  const order = spaceOrder(current);
  const index = order.indexOf(current.activeId) + step;
  if (index >= 0 && index < order.length) switchSpace(order[index] ?? null);
}

/** Adds a space on every project with an unused colour and makes it active; returns its id. */
export function createSpace(name: string): string {
  const current = read();
  // The first space keeps the sidebar as it is; later ones start on every project.
  const projectKeys =
    current.spaces.length === 0 ? [...useUiStateStore.getState().sidebarProjectScopeKeys] : [];
  const used = new Set(current.spaces.map((space) => space.color));
  const space: Space = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    icon: "circle",
    color:
      SPACE_COLORS.find((color) => !used.has(color)) ??
      SPACE_COLORS[current.spaces.length % SPACE_COLORS.length]!,
    projectKeys,
    lastHref: null,
  };
  write({ ...current, spaces: [...current.spaces, space], activeId: space.id });
  useUiStateStore.getState().setSidebarProjectScopeKeys(projectKeys);
  if (current.spaces.length > 0) slideSidebar(1);
  return space.id;
}

export function editSpace(
  id: string,
  patch: Partial<Pick<Space, "name" | "icon" | "color">>,
): void {
  updateSpace(id, (space) => ({ ...space, ...patch }));
}

export function deleteSpace(id: string): void {
  const current = read();
  const index = current.spaces.findIndex((space) => space.id === id);
  if (index === -1) return;
  const spaces = current.spaces.filter((space) => space.id !== id);
  if (current.activeId !== id) {
    write({ ...current, spaces });
    return;
  }
  // Still naming the deleted space, so the switch below always runs, to All when none is left.
  write({ ...current, spaces });
  switchSpace(spaces[Math.min(index, spaces.length - 1)]?.id ?? null);
}

function applyTint(): void {
  const { spaces, activeId } = read();
  const color = spaces.find((space) => space.id === activeId)?.color;
  const root = document.documentElement;
  if (color === undefined) {
    root.style.removeProperty("--fork-space-tint");
    delete root.dataset.forkSpaceTint;
  } else {
    root.style.setProperty("--fork-space-tint", color);
    root.dataset.forkSpaceTint = "";
  }
}

function isInSidebar(path: readonly EventTarget[]): boolean {
  return path.some((node) => node instanceof Element && node.matches('[data-slot="sidebar"]'));
}

/**
 * Upstream's back/forward swipe (`HistorySwipeNavigation`) leaves a swipe over the sidebar to
 * spaces once there are any.
 */
export function sidebarSwipeSwitchesSpaces(path: readonly EventTarget[]): boolean {
  return getSpacesState().spaces.length > 0 && isInSidebar(path);
}

// Same gesture rules as upstream's back/forward swipe: the axis is picked once the gesture has
// moved a little, horizontal travel must clearly dominate, and one gesture moves one space.
const SWIPE_AXIS_LOCK_DISTANCE = 8;
const SWIPE_DISTANCE = 50;
// The desktop app reports when a trackpad scroll, momentum included, ends; elsewhere (and as a
// fallback) a pause this long ends a gesture.
const SWIPE_IDLE_MS = 250;

type Swipe = { kind: "pending"; sumX: number; sumY: number } | { kind: "tracking"; travel: number };

function installSwipe(): () => void {
  if (!isMacPlatform(navigator.platform)) return () => {};
  // null: waiting for a gesture; "done": the rest of this gesture is ignored.
  let swipe: Swipe | "done" | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const reset = () => {
    swipe = null;
  };
  const stopEnd = window.desktopBridge?.onTrackpadScrollEnd(reset);
  const onWheel = (event: WheelEvent) => {
    clearTimeout(idle);
    idle = setTimeout(reset, SWIPE_IDLE_MS);
    if (swipe === null) {
      swipe =
        event.ctrlKey ||
        event.shiftKey ||
        event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
        read().spaces.length === 0 ||
        !isInSidebar(event.composedPath())
          ? "done"
          : { kind: "pending", sumX: 0, sumY: 0 };
    }
    if (swipe === "done") return;
    if (swipe.kind === "pending") {
      swipe.sumX += event.deltaX;
      swipe.sumY += event.deltaY;
      const x = Math.abs(swipe.sumX);
      const y = Math.abs(swipe.sumY);
      if (x + y < SWIPE_AXIS_LOCK_DISTANCE) return;
      swipe = x > 2 * y ? { kind: "tracking", travel: swipe.sumX } : "done";
      if (swipe === "done") return;
    } else {
      swipe.travel += event.deltaX;
    }
    if (Math.abs(swipe.travel) < SWIPE_DISTANCE) return;
    const step = swipe.travel > 0 ? 1 : -1;
    swipe = "done";
    switchSpaceBy(step);
  };
  window.addEventListener("wheel", onWheel, { capture: true, passive: true });
  return () => {
    clearTimeout(idle);
    stopEnd?.();
    window.removeEventListener("wheel", onWheel, { capture: true });
  };
}

function digitIndex(event: KeyboardEvent): number | null {
  const match = /^Digit([1-9])$/.exec(event.code);
  return match ? Number(match[1]) - 1 : null;
}

/**
 * Tints the window, tracks the active space's open thread, switches spaces on a horizontal
 * trackpad swipe over the sidebar, and binds Ctrl-1 (All) to Ctrl-9 on macOS (Cmd-digit already
 * jumps to threads). The server only accepts known keybinding commands, so the keys are fixed.
 */
export function installSpaces(router: AnyRouter): () => void {
  navigate = (href) => void router.history.push(href);

  applyTint();
  const stopTint = subscribe(applyTint);
  const { spaces, activeId } = read();
  const active = spaces.find((space) => space.id === activeId);
  if (active) useUiStateStore.getState().setSidebarProjectScopeKeys(active.projectKeys);

  const recordRoute = () => {
    const { location, matches } = router.state;
    if (!matches.some((match) => match.routeId === "/_chat") || isAppModalPage(location.pathname)) {
      return;
    }
    const href = location.href;
    const current = read();
    if (current.activeId === null) {
      if (current.allLastHref !== href) write({ ...current, allLastHref: href });
      return;
    }
    updateSpace(current.activeId, (space) =>
      space.lastHref === href ? space : { ...space, lastHref: href },
    );
  };
  const stopRoute = router.subscribe("onResolved", recordRoute);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    state = null;
    for (const listener of listeners) listener();
  };
  window.addEventListener("storage", onStorage);

  const stopSwipe = installSwipe();

  const stopKeys = isMacPlatform(navigator.platform)
    ? registerCommands(
        {},
        {
          capture: true,
          onKeyDown: (event) => {
            if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
            const index = digitIndex(event);
            if (index === null || !switchSpaceByIndex(index)) return false;
            event.preventDefault();
            event.stopPropagation();
          },
        },
      )
    : () => {};

  return () => {
    navigate = null;
    stopTint();
    stopRoute();
    stopSwipe();
    stopKeys();
    window.removeEventListener("storage", onStorage);
  };
}
