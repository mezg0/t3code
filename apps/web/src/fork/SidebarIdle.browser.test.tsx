// oxlint-disable t3code/no-mock-soup-in-tests -- fork test, written before upstream added the rule

import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it, vi } from "vite-plus/test";

import { render } from "../../test/render";
import Sidebar from "../components/Sidebar";
import { SidebarProvider } from "../components/ui/sidebar";
import { useHandleNewThread } from "../hooks/useHandleNewThread";
import { useThreadRouteTarget } from "../hooks/useThreadRouteTarget";
import { useProjects, useQuietThreadShells } from "../state/entities";
import { makeThreadFixture } from "../test-fixtures";
import type { Project } from "../types";

vi.mock("../state/entities", { spy: true });
vi.mock("../hooks/useHandleNewThread", { spy: true });
vi.mock("../hooks/useThreadRouteTarget", { spy: true });
vi.mock("../components/sidebar/SidebarChrome", () => ({
  SidebarChromeHeader: () => null,
  SidebarChromeFooter: () => null,
}));

const environmentId = EnvironmentId.make("local");
const project: Project = {
  id: ProjectId.make("web"),
  environmentId,
  title: "web",
  workspaceRoot: "/projects/web",
  repositoryIdentity: null,
  defaultModelSelection: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  scripts: [],
};

function thread(title: string, pinned = false) {
  return makeThreadFixture({
    environmentId,
    id: ThreadId.make(title),
    projectId: project.id,
    title,
    pinnedAt: pinned ? "2026-01-03T00:00:00.000Z" : null,
  });
}

function renderSidebar(threads: ReturnType<typeof thread>[]) {
  const routeThreadRef = scopeThreadRef(environmentId, threads[0]!.id);
  vi.mocked(useProjects).mockReturnValue([project]);
  vi.mocked(useQuietThreadShells).mockReturnValue(threads);
  vi.mocked(useThreadRouteTarget).mockReturnValue({ kind: "server", threadRef: routeThreadRef });
  vi.mocked(useHandleNewThread).mockReturnValue({
    activeDraftThread: null,
    activeThread: null,
    defaultProjectRef: null,
    defaultProjectFallbackReady: true,
    handleNewThread: vi.fn(),
    routeDraftId: null,
    routeThreadRef,
  });
  return render(
    <SidebarProvider>
      <Sidebar routeReveal={{ observedKey: null, pendingKey: null }} />
    </SidebarProvider>,
  );
}

describe("sidebar active threads", () => {
  it("give way to the skyline when there are none", async () => {
    await using screen = await renderSidebar([thread("Pinned one", true)]);
    await expect.element(screen.getByText("Pinned one").first()).toBeInTheDocument();
    await expect.element(screen.getByText("All quiet in the city")).toBeInTheDocument();
  });
});
