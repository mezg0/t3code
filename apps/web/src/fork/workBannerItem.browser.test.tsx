import "~/index.css";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../test/render";
import { ComposerBannerStack } from "~/components/chat/ComposerBannerStack";
import { backgroundWorkNowItems } from "~/components/chat/ThreadActivityBanners";
import { workBannerItem } from "./workBannerItem";

it("keeps Details and Stop working on the composer", async () => {
  const onStop = vi.fn(async () => undefined);
  const item = backgroundWorkNowItems({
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
    locale: undefined,
    stopDisabled: false,
    stopping: false,
    onStop,
    onOpenThread: () => undefined,
  }).background;
  await using screen = await render(<ComposerBannerStack items={[workBannerItem(item!)]} />);
  await expect
    .element(page.getByText("Waiting · Watch the production deploy until it finishes"))
    .toBeVisible();
  await screen.getByRole("button", { name: "Stop", exact: true }).click();
  expect(onStop).toHaveBeenCalledOnce();
  await screen.getByRole("button", { name: "Details", exact: true }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
});

it.each([1000, 340])("keeps a long command and its actions on one line at %ipx", async (width) => {
  const item = backgroundWorkNowItems({
    environmentId: EnvironmentId.make("test"),
    threadId: ThreadId.make("thread"),
    tasks: [
      {
        taskId: "command",
        kind: "command",
        description: "cd ~/code/t3code && export CI=true && ".repeat(8),
        awaited: true,
      },
    ],
    turnItems: [],
    locale: undefined,
    stopDisabled: false,
    stopping: false,
    onStop: async () => undefined,
    onOpenThread: () => undefined,
  }).background;
  await using screen = await render(
    <div style={{ width }} data-testid="frame">
      <ComposerBannerStack items={[workBannerItem(item!)]} />
    </div>,
  );
  const title = screen
    .getByText(/^Waiting · cd/)
    .element()
    .getBoundingClientRect();
  const stop = screen.getByRole("button", { name: "Stop", exact: true });
  await expect.element(stop).toBeVisible();
  const stopBox = stop.element().getBoundingClientRect();
  expect(stopBox.top).toBeLessThan(title.bottom);
  expect(stopBox.bottom).toBeGreaterThan(title.top);
  expect(stopBox.left).toBeGreaterThanOrEqual(title.right);
  expect(stopBox.right).toBeLessThanOrEqual(
    screen.getByTestId("frame").element().getBoundingClientRect().right,
  );
});
