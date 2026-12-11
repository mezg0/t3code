import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { runAtomCommand, squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import type { ScopedProjectRef, ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ThreadGroup } from "@t3tools/contracts/orchestrationV2";
import { DEFAULT_RUNTIME_MODE } from "@t3tools/contracts/providerPolicy";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { getMessages, msg, type M } from "gt-react";

import { stackedThreadToast, toastManager } from "../components/ui/toast";
import {
  type DraftId,
  finalizePromotedDraftThreadByRef,
  useComposerDraftStore,
} from "../composerDraftStore";
import type { NewThreadHandler } from "../hooks/useHandleNewThread";
import { resolveProjectDefaultProviderModelSelection } from "../providerInstances";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { readProject } from "../state/entities";
import { readEnvironment, readEnvironmentProviders } from "../state/environments";
import { readEnvironmentScope } from "../state/session";
import { threadEnvironment } from "../state/threads";
import { DEFAULT_INTERACTION_MODE } from "../types";

// A task is a thread that has never run. Its draft sits in the project's draft slot for this
// pseudo group, so it never replaces the project's ordinary draft; Send adds the thread
// (without the group) and does not start the agent.
const TASK_DRAFT_GROUP: ThreadGroup = { id: "t3fork-task", name: "Task" };

function isTaskDraftGroup(group: ThreadGroup | null | undefined): boolean {
  return group?.id === TASK_DRAFT_GROUP.id;
}

export function isTaskDraft(draftId: DraftId | null | undefined): boolean {
  return draftId
    ? isTaskDraftGroup(useComposerDraftStore.getState().getDraftSession(draftId)?.group)
    : false;
}

export function useIsTaskDraft(draftId: DraftId | null | undefined): boolean {
  return useComposerDraftStore((store) =>
    draftId ? isTaskDraftGroup(store.getDraftSession(draftId)?.group) : false,
  );
}

/** Opens the new-thread screen for a task in `projectRef`, carrying `prompt` when it moves. */
export function openTaskDraft(
  handleNewThread: NewThreadHandler,
  projectRef: ScopedProjectRef,
  prompt?: string,
) {
  return handleNewThread(projectRef, {
    group: TASK_DRAFT_GROUP,
    ...(prompt ? { prompt } : {}),
  });
}

function reportTaskFailure(m: M, description: string | null) {
  toastManager.add(
    stackedThreadToast({
      type: "error",
      title: m(msg("Could not add task")),
      description: description ?? m(msg("An error occurred.")),
    }),
  );
}

function fallbackModelSelection(project: EnvironmentProject): ModelSelection | null {
  const settings = readEnvironment(project.environmentId)?.serverConfig?.settings;
  if (!settings) return project.defaultModelSelection;
  return (
    resolveProjectSettings(settings, project.id, project).settings.defaultModelSelection ??
    project.defaultModelSelection ??
    resolveProjectDefaultProviderModelSelection(
      readEnvironmentProviders(project.environmentId) ?? [],
      settings,
      project.id,
    )
  );
}

function taskTitle(prompt: string): string {
  const firstLine =
    prompt
      .split("\n")
      .find((line) => line.trim().length > 0)
      ?.trim() ?? "";
  return firstLine.length > 120 ? `${firstLine.slice(0, 119)}…` : firstLine;
}

/**
 * Send on a task draft: adds its thread without a message, titled with the text, and opens it.
 * Returns false when there was nothing to add.
 */
export async function addTaskFromDraft(
  draftId: DraftId,
  openThread: (threadRef: ScopedThreadRef) => Promise<unknown>,
): Promise<boolean> {
  const store = useComposerDraftStore.getState();
  const session = store.getDraftSession(draftId);
  const composer = store.getComposerDraft(draftId);
  const prompt = composer?.prompt.trim() ?? "";
  if (!session || prompt.length === 0) return false;
  const m = await getMessages();
  const project = readProject(scopeProjectRef(session.environmentId, session.projectId));
  if (!project) {
    reportTaskFailure(m, m(msg("The task's project is not available.")));
    return false;
  }
  if (!readEnvironmentScope(session.environmentId, AuthOrchestrationOperateScope)) {
    reportTaskFailure(m, m(msg("This connection cannot change threads or projects.")));
    return false;
  }
  const activeProvider = composer?.activeProvider ?? null;
  const modelSelection =
    (activeProvider ? composer?.modelSelectionByProvider[activeProvider] : undefined) ??
    fallbackModelSelection(project);
  if (!modelSelection) {
    reportTaskFailure(m, m(msg("No model is available on this machine.")));
    return false;
  }
  const command = threadEnvironment.create;
  const result = await runAtomCommand(
    appAtomRegistry,
    command,
    {
      environmentId: session.environmentId,
      input: {
        threadId: session.threadId,
        projectId: session.projectId,
        title: taskTitle(prompt),
        modelSelection,
        runtimeMode: session.runtimeMode ?? DEFAULT_RUNTIME_MODE,
        interactionMode: DEFAULT_INTERACTION_MODE,
        branch: null,
        worktreePath: null,
      },
    },
    { label: command.label, reportFailure: false, reportDefect: true },
  );
  if (result._tag === "Failure") {
    reportTaskFailure(m, thrownErrorMessage(squashAtomCommandFailure(result), m) ?? null);
    return false;
  }
  const threadRef = scopeThreadRef(session.environmentId, session.threadId);
  // Finalizing hands the draft's composer to the thread; a task keeps only its title.
  useComposerDraftStore.getState().clearComposerContent(draftId);
  await openThread(threadRef);
  finalizePromotedDraftThreadByRef(threadRef);
  return true;
}
