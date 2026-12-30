import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
} from "@t3tools/client-runtime/state/thread-status";
import { useState } from "react";
import { resolveThreadLastVisitedAt } from "../components/Sidebar.logic";
import { useUiStateStore } from "../uiStateStore";

/** Statuses only the user can move on: a question, a failure, or a result not yet read. */
function threadNeedsYou(thread: EnvironmentThreadShell, lastVisitedAt: string | undefined) {
  const status = resolveThreadListRowStatus({ ...thread, lastVisitedAt });
  switch (status) {
    case "approval":
    case "input":
    case "action":
    case "request":
    case "failed":
    case "limited":
      return true;
    case "ready":
      return hasUnseenCompletion({ ...thread, lastVisitedAt });
    default:
      return false;
  }
}

const groupKey = (thread: EnvironmentThreadShell) =>
  thread.group ? `${thread.environmentId}:${thread.group.id}` : null;
const threadKey = (thread: EnvironmentThreadShell) =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

/**
 * Active threads with the ones that need the user first; `count` is how many lead.
 * A group moves as one when any member needs the user. The open thread keeps the place it
 * had when it was opened, so reading it doesn't pull the row out from under the pointer.
 */
export function useNeedsYouFirst(
  threads: readonly EnvironmentThreadShell[],
  routeThreadKey: string | null,
  enabled: boolean,
): { readonly threads: readonly EnvironmentThreadShell[]; readonly count: number } {
  const localVisits = useUiStateStore((state) => state.threadLastVisitedAtById);
  const needs = (thread: EnvironmentThreadShell) =>
    threadNeedsYou(
      thread,
      resolveThreadLastVisitedAt(thread.lastVisitedAt, localVisits[threadKey(thread)]),
    );
  const routeThread =
    routeThreadKey === null ? undefined : threads.find((t) => threadKey(t) === routeThreadKey);
  const [held, setHeld] = useState({ key: routeThreadKey, needs: false });
  let heldNeeds = held.needs;
  if (held.key !== routeThreadKey) {
    heldNeeds = routeThread !== undefined && needs(routeThread);
    setHeld({ key: routeThreadKey, needs: heldNeeds });
  }
  if (!enabled) return { threads, count: 0 };

  const flagged = (thread: EnvironmentThreadShell) =>
    (heldNeeds && threadKey(thread) === routeThreadKey) || needs(thread);
  const flaggedGroups = new Set<string>();
  for (const thread of threads) {
    const group = groupKey(thread);
    if (group !== null && flagged(thread)) flaggedGroups.add(group);
  }
  const first: EnvironmentThreadShell[] = [];
  const rest: EnvironmentThreadShell[] = [];
  for (const thread of threads) {
    const group = groupKey(thread);
    const leads = group === null ? flagged(thread) : flaggedGroups.has(group);
    (leads ? first : rest).push(thread);
  }
  if (first.length === 0) return { threads, count: 0 };
  return { threads: [...first, ...rest], count: first.length };
}
