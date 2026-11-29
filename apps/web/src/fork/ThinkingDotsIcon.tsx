import type { CSSProperties } from "react";
import "./ThinkingDotsIcon.css";

/** Row, column and tier (Manhattan distance from the apex) of each dot in a 7×7 grid.
 * After the "Shelf Descent" loader from dotmatrix.zzzzshawn.cloud, redrawn in CSS. */
const DOTS = [
  [1, 3, 0],
  [2, 2, 2],
  [2, 4, 2],
  [3, 1, 4],
  [3, 3, 2],
  [3, 5, 4],
  [4, 0, 6],
  [4, 2, 4],
  [4, 4, 4],
  [4, 6, 6],
] as const;

/** Rows sit further apart than columns so the triangle fills the 16px icon slot. */
const COLUMN_PITCH = 2.2;
const ROW_PITCH = 3.6;

/** The live "Thinking" row's icon: a band of light dropping through a triangle of dots.
 * It runs only while an ancestor sets `--visible-animation-state` (observeVisibleAnimation). */
export function ThinkingDotsIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden data-thinking-dots className="block size-4 shrink-0">
      {DOTS.map(([row, col, tier]) => (
        <circle
          key={`${row},${col}`}
          cx={1.4 + col * COLUMN_PITCH}
          cy={8 + (row - 2.5) * ROW_PITCH}
          r={1.4}
          data-core={row === 3 && col === 3 ? "" : undefined}
          style={{ "--thinking-dots-tier": tier } as CSSProperties}
        />
      ))}
    </svg>
  );
}
