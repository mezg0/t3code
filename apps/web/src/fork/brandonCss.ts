// Fork: Brandon's layout and styling CSS (`brandon.css`), applied whatever theme is selected.
// Colours stay in the theme (`brandon-theme.json`). It goes in an adopted stylesheet after the
// document's own and after the theme's (see themeCss.ts), so its rules win the same way a theme's
// CSS does. The CSS reads theme variables only, so it suits any palette.
import brandonCss from "./brandon.css?raw";

let sheet: CSSStyleSheet | null = null;

export function applyBrandonCss(css: string = brandonCss): void {
  if (typeof document === "undefined" || typeof CSSStyleSheet === "undefined") return;
  if (!sheet) {
    sheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  sheet.replaceSync(css);
}

// Live design iteration: an edit to brandon.css swaps the rules in place under `vp run dev:web`.
if (import.meta.hot) {
  import.meta.hot.accept("./brandon.css?raw", (module) => {
    if (module) applyBrandonCss(module.default as string);
  });
}
