// A crescent moon over water in the sidebar skyline's dot-matrix style: whole pixels, an ordered
// (Bayer 4×4) dither for the glow, and no motion.
const WIDTH = 93;
const HEIGHT = 56;
const HORIZON = 38;
const MOON = { x: 60, y: 17, r: 9 };
const SHADOW = { x: 64, y: 13, r: 8.5 };
const GLOW = 8;
const STARS = [
  [8, 6],
  [20, 14],
  [31, 4],
  [44, 10],
  [84, 6],
  [77, 24],
  [14, 27],
  [38, 22],
  [88, 30],
] as const;
// Water lines below the horizon: [row, dash spacing].
const WATER = [
  [41, 3],
  [44, 4],
  [47, 5],
  [51, 6],
] as const;
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function scenePixels(): string {
  const lit = new Set<string>();
  const light = (x: number, y: number) => lit.add(`${x},${y}`);
  for (const [x, y] of STARS) light(x, y);
  for (let y = 0; y < HORIZON; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const fromMoon = Math.hypot(x - MOON.x, y - MOON.y);
      const inShadow = Math.hypot(x - SHADOW.x, y - SHADOW.y) <= SHADOW.r;
      if (fromMoon <= MOON.r) {
        if (!inShadow) light(x, y);
      } else if (fromMoon < MOON.r + GLOW) {
        const glow = 0.5 * (1 - (fromMoon - MOON.r) / GLOW);
        if (glow * 16 > BAYER[y % 4]![x % 4]! + 0.5) light(x, y);
      }
    }
  }
  for (let x = 0; x < WIDTH; x += 2) light(x, HORIZON);
  for (const [index, [y, spacing]] of WATER.entries()) {
    const reflection = 7 - index * 1.5;
    for (let x = 0; x < WIDTH; x++) {
      const underMoon = Math.abs(x - MOON.x) <= reflection;
      if (underMoon ? x % 2 === 0 : x % (spacing * 2) === (index % 2) * spacing) light(x, y);
    }
  }
  for (let y = HORIZON + 2; y < HEIGHT; y += 2) {
    const half = Math.max(1, 6 - (y - HORIZON) / 3);
    for (let x = Math.round(MOON.x - half); x <= MOON.x + half; x++) {
      if ((x + y) % 3 === 0) light(x, y);
    }
  }
  return [...lit]
    .map((key) => {
      const [x, y] = key.split(",");
      return `M${x} ${y}h1v1h-1z`;
    })
    .join("");
}

const SCENE_PATH = scenePixels();

/** Stands in for the icon on an empty thread. */
export function EmptyThreadScene() {
  return (
    <svg
      aria-hidden
      width={WIDTH * 2}
      height={HEIGHT * 2}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      className="mb-2 shrink-0 text-muted-foreground"
    >
      <path d={SCENE_PATH} />
    </svg>
  );
}
