import "./ThinkingDotsIcon.css";

/** After the "Core Echo" loader (dotm-3x3-6) from dotmatrix.zzzzshawn.cloud, redrawn in CSS. */
const OFFSETS = [-1, 0, 1] as const;

/** The live "Thinking" row's icon: rings rippling out from the centre of a 3×3 grid of dots.
 * It runs only while an ancestor sets `--visible-animation-state` (observeVisibleAnimation). */
export function ThinkingDotsIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden data-thinking-dots className="block size-4 shrink-0">
      {OFFSETS.flatMap((row) =>
        OFFSETS.map((col) => (
          <circle
            key={`${row},${col}`}
            cx={8 + col * 5}
            cy={8 + row * 5}
            r={1.9}
            data-ring={Math.abs(row) + Math.abs(col)}
          />
        )),
      )}
    </svg>
  );
}
