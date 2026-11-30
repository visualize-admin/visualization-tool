import { Page } from "@playwright/test";

// Scrollbars that take up space, as on Windows, instead of macOS overlay scrollbars.
const CLASSIC_SCROLLBARS =
  "::-webkit-scrollbar { width: 15px; height: 15px; } ::-webkit-scrollbar-thumb { background: #888; }";

export const addClassicScrollbars = (page: Page) => {
  return page.addInitScript((css) => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = css;
      document.head.append(style);
    });
  }, CLASSIC_SCROLLBARS);
};
