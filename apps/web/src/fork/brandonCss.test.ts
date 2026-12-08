import { afterEach, expect, it, vi } from "vite-plus/test";

class FakeSheet {
  text = "";
  replaceSync(text: string) {
    this.text = text;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("adds the fork's CSS once, after the sheets already adopted, and replaces it in place", async () => {
  const themeSheet = new FakeSheet();
  const document = { adoptedStyleSheets: [themeSheet] as FakeSheet[] };
  vi.stubGlobal("CSSStyleSheet", FakeSheet);
  vi.stubGlobal("document", document);
  const { applyBrandonCss } = await import("./brandonCss");

  applyBrandonCss(".first {}");
  expect(document.adoptedStyleSheets).toHaveLength(2);
  expect(document.adoptedStyleSheets[0]).toBe(themeSheet);
  expect(document.adoptedStyleSheets[1]?.text).toBe(".first {}");

  applyBrandonCss(".next {}");
  expect(document.adoptedStyleSheets).toHaveLength(2);
  expect(document.adoptedStyleSheets[1]?.text).toBe(".next {}");
});
