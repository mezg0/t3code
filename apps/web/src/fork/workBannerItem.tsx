import type { ComposerBannerStackItem } from "~/components/chat/ComposerBannerStack";
import type { ThreadNowItem } from "~/components/chat/ThreadNow";

/** Background work as a notice attached to the composer instead of a line in the timeline. */
export function workBannerItem(item: ThreadNowItem): ComposerBannerStackItem {
  return {
    ...item,
    variant: "default",
    layout: "inline",
    actions: item.actions ? (
      <span className="flex shrink-0 items-baseline gap-2.5 pe-1.5 text-muted-foreground pointer-coarse:[&_[data-slot=inline-button]]:relative pointer-coarse:[&_[data-slot=inline-button]]:after:absolute pointer-coarse:[&_[data-slot=inline-button]]:after:-inset-x-1.5 pointer-coarse:[&_[data-slot=inline-button]]:after:-inset-y-2">
        {item.actions}
      </span>
    ) : undefined,
  };
}
