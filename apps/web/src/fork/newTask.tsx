import { scopedProjectKey } from "@t3tools/client-runtime/environment";
import { pickableProjectGroups } from "@t3tools/client-runtime/state/project-grouping";
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  DEFAULT_RUNTIME_MODE,
  type ModelSelection,
  type RuntimeMode,
  type ScopedProjectRef,
} from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { msg, T, useGT } from "gt-react";
import { useState } from "react";
import { create } from "zustand";

import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { stackedThreadToast, toastManager } from "../components/ui/toast";
import { useComposerDraftStore } from "../composerDraftStore";
import { useScratchProject } from "../hooks/useScratchProject";
import { useEnvironmentLookups, useSortedProjectGroups } from "../components/CommandPaletteLookups";
import { buildSidebarProjectPickerEntries } from "../sidebarProjectGrouping";
import { m } from "../i18n/messages";
import { newThreadId } from "../lib/utils";
import { resolveProjectDefaultProviderModelSelection } from "../providerInstances";
import { readEnvironment, readEnvironmentProviders } from "../state/environments";
import { threadEnvironment } from "../state/threads";
import { useOrchestrationCommand } from "../state/use-orchestration-command";
import { DEFAULT_INTERACTION_MODE } from "../types";

// A task is a thread that has never run: a titled to-do in the inbox. Sending in it starts the
// agent, and settling it checks it off.

const NO_PROJECT = "none";

const useNewTaskRequest = create<{
  readonly request: { projectRef: ScopedProjectRef | null } | null;
}>(() => ({ request: null }));

/** Opens the New task dialog, starting on `projectRef` (a scratch project means No project). */
export function openNewTaskDialog(projectRef: ScopedProjectRef | null): void {
  useNewTaskRequest.setState({ request: { projectRef } });
}

function closeNewTaskDialog(): void {
  useNewTaskRequest.setState({ request: null });
}

// Sending in a task uses the composer's model as a new thread would, so this only needs to be valid.
function taskThreadDefaults(
  project: EnvironmentProject,
): { modelSelection: ModelSelection; runtimeMode: RuntimeMode } | null {
  const settings = readEnvironment(project.environmentId)?.serverConfig?.settings;
  const projectSettings = settings
    ? resolveProjectSettings(settings, project.id, project).settings
    : null;
  const drafts = useComposerDraftStore.getState();
  const sticky =
    drafts.stickyActiveProvider === null
      ? undefined
      : drafts.stickyModelSelectionByProvider[drafts.stickyActiveProvider];
  const modelSelection =
    projectSettings?.defaultModelSelection ??
    sticky ??
    project.defaultModelSelection ??
    (settings
      ? resolveProjectDefaultProviderModelSelection(
          readEnvironmentProviders(project.environmentId) ?? [],
          settings,
          project.id,
        )
      : null);
  if (!modelSelection) return null;
  return {
    modelSelection,
    runtimeMode: projectSettings?.defaultRuntimeMode ?? DEFAULT_RUNTIME_MODE,
  };
}

function reportTaskFailure(description: string | null) {
  toastManager.add(
    stackedThreadToast({
      type: "error",
      title: m(msg("Could not add task")),
      description: description ?? m(msg("An error occurred.")),
    }),
  );
}

function NewTaskForm({
  initialProjectRef,
}: {
  readonly initialProjectRef: ScopedProjectRef | null;
}) {
  const gt = useGT();
  const scratch = useScratchProject();
  const createThread = useOrchestrationCommand(threadEnvironment.create, {
    reportFailure: false,
  });
  // The sidebar's grouping, order and names, as the command palette's project picker uses.
  const { environmentLabelById } = useEnvironmentLookups();
  const projectGroups = useSortedProjectGroups(environmentLabelById);
  const options = buildSidebarProjectPickerEntries({
    groups: pickableProjectGroups(projectGroups),
    preferredProjectRef: initialProjectRef,
  })
    .filter(
      ({ targetProject }) =>
        !isScratchProject(
          targetProject,
          scratch.scratchWorkspaceRootFor(targetProject.environmentId),
        ),
    )
    .map(({ group, targetProject, isPreferred }) => ({
      key: scopedProjectKey({
        environmentId: targetProject.environmentId,
        projectId: targetProject.id,
      }),
      label: group.displayName,
      project: targetProject,
      isPreferred,
    }));
  const noProjectEnvironmentId = scratch.scratchEnvironmentId(
    initialProjectRef?.environmentId ?? null,
  );
  const [projectKey, setProjectKey] = useState(
    () =>
      options.find((option) => option.isPreferred)?.key ??
      (noProjectEnvironmentId === null ? options[0]?.key : NO_PROJECT) ??
      NO_PROJECT,
  );
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmed = title.trim();

  const items: Record<string, string> =
    noProjectEnvironmentId === null ? {} : { [NO_PROJECT]: gt`No project` };
  for (const option of options) items[option.key] = option.label;

  const resolveProject = async (): Promise<EnvironmentProject | null> => {
    if (projectKey !== NO_PROJECT) {
      return options.find((option) => option.key === projectKey)?.project ?? null;
    }
    if (noProjectEnvironmentId === null) return null;
    return scratch.openScratchProject(noProjectEnvironmentId, m(msg("Could not add task")));
  };

  const addTask = async (): Promise<boolean> => {
    const project = await resolveProject();
    if (!project) return false;
    const defaults = taskThreadDefaults(project);
    if (!defaults) {
      reportTaskFailure(m(msg("No model is available on this machine.")));
      return false;
    }
    const result = await createThread({
      environmentId: project.environmentId,
      input: {
        threadId: newThreadId(),
        projectId: project.id,
        title: trimmed,
        modelSelection: defaults.modelSelection,
        runtimeMode: defaults.runtimeMode,
        interactionMode: DEFAULT_INTERACTION_MODE,
        branch: null,
        worktreePath: null,
      },
    });
    if (result._tag === "Failure") {
      reportTaskFailure(thrownErrorMessage(squashAtomCommandFailure(result), m) ?? null);
      return false;
    }
    return true;
  };

  const save = async () => {
    if (saving || trimmed.length === 0) return;
    setSaving(true);
    const added = await addTask().catch((error: unknown) => {
      reportTaskFailure(thrownErrorMessage(error, m) ?? null);
      return false;
    });
    setSaving(false);
    if (added) closeNewTaskDialog();
  };

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <DialogHeader>
        <DialogTitle>
          <T>New task</T>
        </DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <div className="grid gap-3">
          <Input
            aria-label={gt`Task`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={gt`What needs doing?`}
            disabled={saving}
            autoFocus
          />
          <div className="grid gap-1.5">
            <Label htmlFor="new-task-project">
              <T>Project</T>
            </Label>
            <Select
              value={projectKey}
              items={items}
              onValueChange={(value) => {
                if (typeof value === "string") setProjectKey(value);
              }}
            >
              <SelectTrigger id="new-task-project" disabled={saving}>
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {noProjectEnvironmentId === null ? null : (
                  <SelectItem value={NO_PROJECT}>
                    <T>No project</T>
                  </SelectItem>
                )}
                {options.map((option) => (
                  <SelectItem key={option.key} value={option.key}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
        </div>
      </DialogPanel>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          <T>Cancel</T>
        </DialogClose>
        <Button type="submit" disabled={saving || trimmed.length === 0}>
          {saving ? gt`Adding…` : gt`Add task`}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Hosted once at the root, so the shortcut and the command palette can open it from anywhere. */
export function NewTaskDialogHost() {
  const request = useNewTaskRequest((state) => state.request);
  return (
    <Dialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) closeNewTaskDialog();
      }}
    >
      <DialogPopup className="max-w-md">
        {request ? <NewTaskForm initialProjectRef={request.projectRef} /> : null}
      </DialogPopup>
    </Dialog>
  );
}
