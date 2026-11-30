import "~/index.css";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../test/render";
import { ComposerBannerStack } from "~/components/chat/ComposerBannerStack";
import { backgroundWorkNowItem } from "~/components/chat/ThreadActivityBanners";
import { workBannerItem } from "./workBannerItem";

it("keeps Details and Stop working on the composer", async () => {
  const onStop = vi.fn(async () => undefined);
  const item = backgroundWorkNowItem({
    environmentId: EnvironmentId.make("test"),
    threadId: ThreadId.make("thread"),
    tasks: [
      {
        taskId: "monitor",
        kind: "monitor",
        description: "Watch the production deploy until it finishes",
        awaited: true,
      },
    ],
    turnItems: [],
    stopDisabled: false,
    stopping: false,
    onStop,
    onOpenThread: () => undefined,
  });
  await using screen = await render(<ComposerBannerStack items={[workBannerItem(item!)]} />);
  await expect
    .element(page.getByText("Waiting · Watch the production deploy until it finishes"))
    .toBeVisible();
  await screen.getByRole("button", { name: "Stop", exact: true }).click();
  expect(onStop).toHaveBeenCalledOnce();
  await screen.getByRole("button", { name: "Details", exact: true }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
});
