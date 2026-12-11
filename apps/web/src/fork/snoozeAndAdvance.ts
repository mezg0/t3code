import type { SnoozePreset } from "@t3tools/client-runtime/state/thread-settled";
import type { ScopedThreadRef } from "@t3tools/contracts";

type SnoozeAndAdvance = (
  threadRef: ScopedThreadRef,
  preset: Pick<SnoozePreset, "snoozedUntil">,
) => void;

let registeredSnoozeAndAdvance: SnoozeAndAdvance | null = null;

/** The sidebar's snooze, which moves off the open thread like settling does. */
export function registerSnoozeAndAdvance(handler: SnoozeAndAdvance): () => void {
  registeredSnoozeAndAdvance = handler;
  return () => {
    if (registeredSnoozeAndAdvance === handler) registeredSnoozeAndAdvance = null;
  };
}

/** False means no sidebar is mounted; snooze in place. */
export function snoozeAndAdvance(
  threadRef: ScopedThreadRef,
  preset: Pick<SnoozePreset, "snoozedUntil">,
): boolean {
  if (!registeredSnoozeAndAdvance) return false;
  registeredSnoozeAndAdvance(threadRef, preset);
  return true;
}
