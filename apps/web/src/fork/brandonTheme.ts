// Fork: the brandon theme (colours only) ships with the frontend. `brandon-theme.json` is its one
// source of truth; each build installs it into the ordinary theme library (Settings → Appearance), and
// replaces the installed copy in place whenever the file changes. It is selected once, on the
// first launch that installs it, so picking another theme afterwards sticks.
import { setTheme } from "../hooks/useTheme";
import {
  getCustomThemes,
  installCustomTheme,
  parseThemeFile,
  updateCustomTheme,
} from "../themePalette";
import brandonThemeFile from "./brandon-theme.json";

// Not `brandon`: Zeus still publishes an environment theme with that id, and a custom theme
// would shadow it.
export const BRANDON_THEME_ID = "brandon-fork";
const INSTALLED_KEY = "t3code:fork:brandon-theme:installed";
const SELECTED_KEY = "t3code:fork:brandon-theme:selected";

function fingerprint(text: string): string {
  let hash = 2_166_136_261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return `${text.length}:${(hash >>> 0).toString(36)}`;
}

export function registerBrandonTheme(): void {
  if (typeof window === "undefined") return;
  try {
    const theme = parseThemeFile({ ...brandonThemeFile, id: BRANDON_THEME_ID });
    const version = fingerprint(JSON.stringify(brandonThemeFile));
    const installed = getCustomThemes().some((existing) => existing.id === BRANDON_THEME_ID);
    if (!installed) {
      installCustomTheme(theme);
    } else if (window.localStorage.getItem(INSTALLED_KEY) !== version) {
      updateCustomTheme(theme);
    }
    window.localStorage.setItem(INSTALLED_KEY, version);

    if (window.localStorage.getItem(SELECTED_KEY) === null && setTheme(BRANDON_THEME_ID)) {
      window.localStorage.setItem(SELECTED_KEY, new Date().toISOString());
    }
  } catch (error) {
    console.error("[fork] Could not install the brandon theme.", error);
  }
}
