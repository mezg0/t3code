import { SortableSidebarMarker } from "../components/sidebar/SidebarListMarkers";
import { CollapsibleSectionHeader } from "../components/ui/collapsible-section-header";

/** A label inside the active section, styled like the shelf headers below it. */
export function SidebarNeedsYouLabel(props: {
  marker: "needs-you-header" | "everything-else-header";
  label: string;
  count: number;
}) {
  return (
    <SortableSidebarMarker
      marker={props.marker}
      data-testid={`sidebar-${props.marker}`}
      className="pointer-events-none relative mx-0.5 h-8"
    >
      <CollapsibleSectionHeader
        accessory={<span className="font-normal tabular-nums">{props.count}</span>}
      >
        {props.label}
      </CollapsibleSectionHeader>
    </SortableSidebarMarker>
  );
}
