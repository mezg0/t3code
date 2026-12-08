import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const setTheme = vi.hoisted(() => vi.fn((_theme: string) => true));
vi.mock(import("../hooks/useTheme"), () => ({ setTheme }) as never);

import {
  CUSTOM_THEMES_STORAGE_KEY,
  getCustomThemes,
  invalidateCustomThemes,
} from "../themePalette";
import brandonThemeFile from "./brandon-theme.json";
import { BRANDON_THEME_ID, registerBrandonTheme } from "./brandonTheme";

let stored: Map<string, string>;

function storedThemes(): Array<{ id: string; label: string; css?: string }> {
  return JSON.parse(stored.get(CUSTOM_THEMES_STORAGE_KEY) ?? "[]");
}

// A fresh launch: storage survives, the in-memory theme library does not.
function launch() {
  invalidateCustomThemes();
  registerBrandonTheme();
}

beforeEach(() => {
  stored = new Map();
  setTheme.mockClear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("registerBrandonTheme", () => {
  it("installs the theme next to the user's own and selects it on the first launch", () => {
    stored.set(
      CUSTOM_THEMES_STORAGE_KEY,
      JSON.stringify([
        { id: "mine", label: "Mine", appearance: "dark", colors: { canvas: "#101010" } },
      ]),
    );

    launch();

    expect(storedThemes().map((theme) => theme.id)).toEqual(["mine", BRANDON_THEME_ID]);
    const installed = getCustomThemes().find((theme) => theme.id === BRANDON_THEME_ID);
    expect(installed?.label).toBe(brandonThemeFile.name);
    // Colours only: the layout CSS is always on (brandonCss.ts), not part of the theme.
    expect(installed?.css).toBeUndefined();
    expect(setTheme).toHaveBeenCalledExactlyOnceWith(BRANDON_THEME_ID);
  });

  it("never selects it again, so another theme stays chosen", () => {
    launch();
    launch();
    launch();

    expect(setTheme).toHaveBeenCalledOnce();
    expect(storedThemes().filter((theme) => theme.id === BRANDON_THEME_ID)).toHaveLength(1);
  });

  it("leaves storage alone when the file has not changed", () => {
    launch();
    const before = stored.get(CUSTOM_THEMES_STORAGE_KEY);
    const setItem = vi.spyOn(window.localStorage, "setItem");

    launch();

    expect(setItem).not.toHaveBeenCalledWith(CUSTOM_THEMES_STORAGE_KEY, expect.anything());
    expect(stored.get(CUSTOM_THEMES_STORAGE_KEY)).toBe(before);
  });

  it("replaces an older copy in place when a build ships a changed file", () => {
    stored.set(
      CUSTOM_THEMES_STORAGE_KEY,
      JSON.stringify([
        {
          id: BRANDON_THEME_ID,
          label: "Old",
          appearance: "dark",
          colors: { canvas: "#000000" },
          css: ".old { color: red; }",
        },
        { id: "mine", label: "Mine", appearance: "dark", colors: { canvas: "#101010" } },
      ]),
    );
    stored.set("t3code:fork:brandon-theme:installed", "an older build");

    launch();

    const themes = storedThemes();
    expect(themes.map((theme) => theme.id)).toEqual([BRANDON_THEME_ID, "mine"]);
    expect(themes[0]?.label).toBe(brandonThemeFile.name);
    expect(themes[0]?.css).toBeUndefined();
  });

  it("installs it again if it was deleted, without selecting it", () => {
    launch();
    stored.set(CUSTOM_THEMES_STORAGE_KEY, "[]");
    setTheme.mockClear();

    launch();

    expect(storedThemes().map((theme) => theme.id)).toEqual([BRANDON_THEME_ID]);
    expect(setTheme).not.toHaveBeenCalled();
  });
});
