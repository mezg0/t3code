import { T, useGT } from "gt-react";
import {
  BookIcon,
  BriefcaseIcon,
  CircleIcon,
  CodeIcon,
  CoffeeIcon,
  FlaskConicalIcon,
  Gamepad2Icon,
  GlobeIcon,
  HeartIcon,
  HouseIcon,
  LayersIcon,
  LeafIcon,
  type LucideIcon,
  MoonIcon,
  MusicIcon,
  PaletteIcon,
  PlusIcon,
  RocketIcon,
  ScaleIcon,
  StarIcon,
  ZapIcon,
} from "lucide-react";
import { type MouseEvent, useState } from "react";

import { type CommandPaletteActionItem, ITEM_ICON_CLASS } from "../components/CommandPalette.logic";
import { Popover, PopoverPopup } from "../components/ui/popover";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { readLocalApi } from "../localApi";
import { cn } from "../lib/utils";
import {
  createSpace,
  deleteSpace,
  editSpace,
  type Space,
  SPACE_COLORS,
  SPACE_ICONS,
  type SpaceIcon,
  switchSpace,
  useSpaces,
} from "./spaces";

const ICONS: Record<SpaceIcon, LucideIcon> = {
  circle: CircleIcon,
  house: HouseIcon,
  briefcase: BriefcaseIcon,
  scale: ScaleIcon,
  code: CodeIcon,
  rocket: RocketIcon,
  flask: FlaskConicalIcon,
  book: BookIcon,
  music: MusicIcon,
  heart: HeartIcon,
  star: StarIcon,
  zap: ZapIcon,
  coffee: CoffeeIcon,
  gamepad: Gamepad2Icon,
  palette: PaletteIcon,
  globe: GlobeIcon,
  leaf: LeafIcon,
  moon: MoonIcon,
};

function SpaceGlyph({ space, className }: { readonly space: Space; readonly className?: string }) {
  const Icon = ICONS[space.icon];
  return <Icon aria-hidden className={cn("size-4", className)} style={{ color: space.color }} />;
}

function SpaceEditor({ space }: { readonly space: Space }) {
  const gt = useGT();
  return (
    <div className="flex w-56 flex-col gap-3">
      <input
        aria-label={gt`Space name`}
        placeholder={gt`Space name`}
        defaultValue={space.name}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        onChange={(event) => {
          const name = event.target.value.trim();
          if (name.length > 0) editSpace(space.id, { name });
        }}
        className="h-8 rounded-lg bg-sidebar-row-selected px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      <div className="grid grid-cols-6 gap-1" role="radiogroup" aria-label={gt`Icon`}>
        {SPACE_ICONS.map((icon) => {
          const Icon = ICONS[icon];
          const selected = icon === space.icon;
          return (
            <button
              key={icon}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={icon}
              onClick={() => editSpace(space.id, { icon })}
              className={cn(
                "grid size-8 place-items-center rounded-lg transition-colors",
                selected
                  ? "bg-sidebar-row-selected text-foreground"
                  : "text-muted-foreground hover:bg-sidebar-row-hover hover:text-foreground",
              )}
            >
              <Icon aria-hidden className="size-4" />
            </button>
          );
        })}
      </div>
      <div className="flex justify-between" role="radiogroup" aria-label={gt`Colour`}>
        {SPACE_COLORS.map((color) => {
          const selected = color === space.color;
          return (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={color}
              onClick={() => editSpace(space.id, { color })}
              className={cn(
                "size-5 rounded-full ring-offset-2 ring-offset-popover transition-shadow",
                selected ? "ring-2 ring-foreground/70" : "hover:ring-2 hover:ring-foreground/25",
              )}
              style={{ backgroundColor: color }}
            />
          );
        })}
      </div>
    </div>
  );
}

function SpaceButton({
  space,
  index,
  active,
  onEdit,
}: {
  readonly space: Space;
  readonly index: number;
  readonly active: boolean;
  readonly onEdit: (anchor: HTMLElement) => void;
}) {
  const gt = useGT();
  const onContextMenu = (event: MouseEvent<HTMLButtonElement>) => {
    const api = readLocalApi();
    if (!api) return;
    event.preventDefault();
    const anchor = event.currentTarget;
    void api.contextMenu
      .show(
        [
          { id: "edit", label: gt`Edit space` },
          { id: "delete", label: gt`Delete space`, destructive: true },
        ],
        { x: event.clientX, y: event.clientY },
      )
      .then((clicked) => {
        if (clicked === "edit") onEdit(anchor);
        if (clicked === "delete") deleteSpace(space.id);
      });
  };
  return (
    <SharedTooltipTrigger
      label={
        <>
          {space.name}
          {index < 8 ? <span className="ms-2 text-muted-foreground">⌃{index + 2}</span> : null}
        </>
      }
      render={
        <button
          type="button"
          aria-label={space.name}
          aria-pressed={active}
          onClick={() => switchSpace(space.id)}
          onDoubleClick={(event) => onEdit(event.currentTarget)}
          onContextMenu={onContextMenu}
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-lg transition-[background-color,opacity]",
            active ? "bg-sidebar-row-selected" : "opacity-45 hover:opacity-100",
          )}
        />
      }
    >
      <SpaceGlyph space={space} />
    </SharedTooltipTrigger>
  );
}

/** Fork: Arc-style space icons above the sidebar's footer icons. */
export function SpaceSwitcher() {
  const gt = useGT();
  const { spaces, activeId } = useSpaces();
  const [editing, setEditing] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const editingSpace = editing ? spaces.find((space) => space.id === editing.id) : undefined;
  return (
    <div className="flex min-w-0 items-center gap-0.5 px-1" role="group" aria-label={gt`Spaces`}>
      {spaces.length > 0 ? (
        <SharedTooltipTrigger
          label={
            <>
              <T>All</T>
              <span className="ms-2 text-muted-foreground">⌃1</span>
            </>
          }
          render={
            <button
              type="button"
              aria-label={gt`All`}
              aria-pressed={activeId === null}
              onClick={() => switchSpace(null)}
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-lg text-foreground transition-[background-color,opacity]",
                activeId === null ? "bg-sidebar-row-selected" : "opacity-45 hover:opacity-100",
              )}
            />
          }
        >
          <LayersIcon aria-hidden className="size-4" />
        </SharedTooltipTrigger>
      ) : null}
      {spaces.map((space, index) => (
        <SpaceButton
          key={space.id}
          space={space}
          index={index}
          active={space.id === activeId}
          onEdit={(anchor) => setEditing({ id: space.id, anchor })}
        />
      ))}
      <SharedTooltipTrigger
        label={<T>New space</T>}
        render={
          <button
            type="button"
            aria-label={gt`New space`}
            onClick={(event) => {
              const anchor = event.currentTarget;
              const id = createSpace(gt`Space ${spaces.length + 1}`);
              setEditing({ id, anchor });
            }}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-60 transition-[background-color,opacity] hover:bg-sidebar-row-hover hover:opacity-100"
          />
        }
      >
        <PlusIcon className="size-3.5" aria-hidden />
      </SharedTooltipTrigger>
      <Popover
        open={editingSpace !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        {editingSpace && editing ? (
          <PopoverPopup anchor={editing.anchor} side="top" align="start" sideOffset={8}>
            <SpaceEditor key={editingSpace.id} space={editingSpace} />
          </PopoverPopup>
        ) : null}
      </Popover>
    </div>
  );
}

/** Fork: one command palette action per space, so typing a space's name switches to it. */
export function useSpacePaletteItems(): CommandPaletteActionItem[] {
  const gt = useGT();
  const { spaces, activeId } = useSpaces();
  if (spaces.length === 0) return [];
  const all: CommandPaletteActionItem = {
    kind: "action",
    value: "action:fork-space:all",
    searchTerms: ["all", "space", "switch space", "all projects"],
    title: gt`Switch to All`,
    description: activeId === null ? gt`Current space` : "⌃1",
    icon: <LayersIcon className={ITEM_ICON_CLASS} />,
    run: async () => switchSpace(null),
  };
  return [
    all,
    ...spaces.map((space, index): CommandPaletteActionItem => ({
      kind: "action",
      value: `action:fork-space:${space.id}`,
      searchTerms: [space.name, "space", "switch space"],
      title: gt`Switch to ${space.name}`,
      description:
        space.id === activeId ? gt`Current space` : index < 8 ? `⌃${index + 2}` : undefined,
      icon: (
        <span className={cn(ITEM_ICON_CLASS, "grid place-items-center")}>
          <SpaceGlyph space={space} />
        </span>
      ),
      run: async () => switchSpace(space.id),
    })),
  ];
}
