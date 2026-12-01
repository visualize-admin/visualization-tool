import { Page } from "@playwright/test";

import { expectNoAxeViolations } from "./a11y";
import { loadChartInLocalStorage } from "./charts-utils";
import { setup } from "./common";
import forestFire from "./fixtures/forest-fire-danger-chart-config.json";

const { expect, test } = setup();

const CANTON_FIELD = Object.keys(forestFire.chartConfig.fields).find((id) =>
  id.endsWith("/canton")
)!;
const LEVEL_FIELD = Object.keys(forestFire.chartConfig.fields).find((id) =>
  id.endsWith("/level")
)!;

test.describe("Table chart", () => {
  test("is a named table with column headers, row headers and no axe violations", async ({
    page,
  }) => {
    await openTable({ page, key: "table-semantics" });
    const table = page.getByRole("grid", { name: "Table" });

    await expect(page.getByRole("grid")).toHaveCount(1);
    // 143 data rows plus the header row.
    await expect(table).toHaveAttribute("aria-rowcount", "144");
    await expect(table.getByRole("columnheader")).toHaveCount(4);
    await expect(
      table.getByRole("rowheader", { name: "Canton of Aargau" })
    ).toBeVisible();
    await expectNoAxeViolations({ page, include: '[role="grid"]' });
  });

  test("sorts a column by keyboard and reports it with aria-sort", async ({
    page,
  }) => {
    await openTable({ page, key: "table-sort" });
    const table = page.getByRole("grid", { name: "Table" });
    const header = table.getByRole("columnheader", { name: /^Canton/ });

    await expect(header).not.toHaveAttribute("aria-sort");
    await page.getByRole("textbox", { name: "Search table" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(header).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(
      table.getByRole("button", { name: "Canton", exact: true })
    ).toBeFocused();
    await page.keyboard.press("Tab");
    const sortButton = table.getByRole("button", { name: "Sort by Canton" });
    await expect(sortButton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(header).toHaveAttribute("aria-sort", "ascending");

    await page.keyboard.press("Enter");
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await expect(sortButton).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(header).toBeFocused();

    // Mouse users can still click the header to sort; the label opens the metadata panel instead.
    const { width } = (await header.boundingBox())!;
    await header.click({ position: { x: width - 4, y: 4 } });
    await expect(header).not.toHaveAttribute("aria-sort");
    await header.click({ position: { x: width - 4, y: 4 } });
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    await table.getByRole("button", { name: "Canton", exact: true }).click();
    const details = page.getByRole("dialog", { name: "Details" });
    await expect(details).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    await expect(header).toHaveAttribute("aria-sort", "ascending");
  });

  test("scrolls a partly hidden cell fully into view when it gets focus", async ({
    page,
  }) => {
    await openTable({ page, key: "table-scroll", groupBy: CANTON_FIELD });
    const table = page.getByRole("grid", { name: "Table" });
    const lastHeader = table.getByRole("columnheader", {
      name: "Danger ratings",
    });
    const firstGroup = table.getByRole("button", { name: "Zurich" });

    // Reaching the last column scrolls the table sideways, which hides part of the first group.
    await focusGrid(page);
    await page.keyboard.press("End");
    await expect(lastHeader).toBeFocused();
    await expect(lastHeader).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("ArrowDown");

    await expect(firstGroup).toBeFocused();
    await expect(firstGroup).toBeInViewport({ ratio: 0.99 });
  });

  test("expands group rows by keyboard and reaches groups below the fold with arrow keys", async ({
    page,
  }) => {
    await openTable({ page, key: "table-groups", groupBy: CANTON_FIELD });
    const table = page.getByRole("grid", { name: "Table" });
    const firstGroup = table.getByRole("button", { name: "Zurich" });

    await expect(firstGroup).toHaveAttribute("aria-expanded", "false");
    const groupCount = Number(await table.getAttribute("aria-rowcount")) - 1;
    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await expect(firstGroup).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(firstGroup).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Enter");
    await expect(firstGroup).toHaveAttribute("aria-expanded", "false");

    // Mouse users can still click anywhere on the group row.
    const groupCell = firstGroup.locator("xpath=..");
    const { width } = (await groupCell.boundingBox())!;
    await groupCell.click({ position: { x: width - 20, y: 10 } });
    await expect(firstGroup).toHaveAttribute("aria-expanded", "true");
    await groupCell.click({ position: { x: width - 20, y: 10 } });
    await expect(firstGroup).toHaveAttribute("aria-expanded", "false");
    await firstGroup.focus();

    // Wait for each group to render and scroll into view, as a person would.
    for (let i = 1; i < groupCount; i++) {
      await page.keyboard.press("ArrowDown");
      await expect(table.locator(":focus")).toBeInViewport();
    }

    const lastGroup = page.locator(":focus");
    await expect(lastGroup).toHaveAttribute("aria-expanded", "false");
    await expect(lastGroup).toBeInViewport();
    await expect(lastGroup.locator("xpath=..")).toHaveAttribute(
      "role",
      "gridcell"
    );
    await expect(
      lastGroup.locator("xpath=../.."),
      "the last group row is the last row of the table"
    ).toHaveAttribute("aria-rowindex", `${groupCount + 1}`);
  });

  test("is a single Tab stop that remembers the last focused cell", async ({
    page,
  }) => {
    await openTable({ page, key: "table-tab-stop" });
    const table = page.getByRole("grid", { name: "Table" });
    const search = page.getByRole("textbox", { name: "Search table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    const cell = table.locator(":focus");
    await expect(cell).toHaveAttribute("data-grid-row", "2");
    await expect(cell).toHaveAttribute("data-grid-col", "1");
    await expect(cell).toHaveCSS("outline-offset", "-2px");

    await page.keyboard.press("Tab");
    await expect(table.locator(":focus")).toHaveCount(0);
    await page.keyboard.press("Shift+Tab");
    await expect(cell).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    await expect(search).toBeFocused();
  });

  test("jumps to the last cell of a long table and back", async ({ page }) => {
    await openTable({ page, key: "table-jumps" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("Control+End");
    const lastCell = table.locator(":focus");
    await expect(lastCell).toHaveAttribute("data-grid-row", "143");
    await expect(lastCell).toHaveAttribute("data-grid-col", "3");
    await expect(lastCell).toBeInViewport({ ratio: 0.99 });

    await page.keyboard.press("PageUp");
    await expect(table.locator(":focus")).toBeInViewport({ ratio: 0.99 });
    expect(
      Number(await table.locator(":focus").getAttribute("data-grid-row"))
    ).toBeLessThan(143);

    await page.keyboard.press("Control+Home");
    await expect(table.getByRole("columnheader").first()).toBeFocused();
  });

  test("returns to the remembered cell after scrolling it out of view", async ({
    page,
  }) => {
    await openTable({ page, key: "table-scrolled-away" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    await expect(table.locator('[data-grid-row="1"]')).toHaveCount(0);

    await page.keyboard.press("Shift+Tab");
    await expect(
      table.locator('[data-grid-row="1"][data-grid-col="0"]')
    ).toBeFocused();
  });

  test("stays in place when the mouse clicks a row far from the remembered cell", async ({
    page,
  }) => {
    await openTable({ page, key: "table-mouse", groupBy: CANTON_FIELD });
    const table = page.getByRole("grid", { name: "Table" });

    await table.getByRole("button", { name: "Bern" }).click();
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    const group = table.getByRole("button", { name: "Geneva" });
    const groupCell = group.locator("xpath=..");
    const { width } = (await groupCell.boundingBox())!;

    await groupCell.click({ position: { x: width - 20, y: 10 } });

    await expect(group).toHaveAttribute("aria-expanded", "true");
    await expect(group).toBeInViewport();
    await expect(table.getByRole("button", { name: "Bern" })).toHaveCount(0);
  });

  test("forgets a remembered row that searching removed", async ({ page }) => {
    await openTable({ page, key: "table-search-focus" });
    const table = page.getByRole("grid", { name: "Table" });
    const search = page.getByRole("textbox", { name: "Search table" });

    await focusGrid(page);
    await page.keyboard.press("Control+End");
    await search.fill("zzzzzz");
    expect(
      await table.evaluate(
        (element) =>
          Number(element.tabIndex === 0) +
          element.querySelectorAll('[tabindex="0"]').length
      )
    ).toBe(1);
    await page.keyboard.press("Tab");
    await expect(table.getByRole("columnheader").last()).toBeFocused();

    await search.fill("");
    await page.keyboard.press("Tab");
    await expect(table.locator(":focus")).toHaveAttribute("data-grid-row", "0");
  });

  test("lets Tab leave the grid after a mouse click on a sort button", async ({
    page,
  }) => {
    await openTable({ page, key: "table-click-sort" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("Enter");
    await page.getByRole("textbox", { name: "Search table" }).click();
    await table.getByRole("button", { name: "Sort by Warning region" }).click();
    await page.keyboard.press("Tab");

    await expect(table.locator(":focus")).toHaveCount(0);
  });

  test("keeps focus on a cell when Space is pressed", async ({ page }) => {
    await openTable({ page, key: "table-space" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    const cell = table.locator(":focus");
    await page.keyboard.press(" ");
    // Space scrolls smoothly, so give a page scroll time to happen.
    await page.waitForTimeout(1000);

    await expect(cell).toBeFocused();
    expect(await table.evaluate((element) => element.scrollTop)).toBe(0);
  });

  test("keeps exactly one Tab stop while a search hides and restores the remembered row", async ({
    page,
  }) => {
    await openTable({ page, key: "table-search-restore" });
    const table = page.getByRole("grid", { name: "Table" });
    const search = page.getByRole("textbox", { name: "Search table" });
    const countTabStops = () =>
      table.evaluate(
        (element) =>
          Number(element.tabIndex === 0) +
          element.querySelectorAll('[tabindex="0"]').length
      );

    await focusGrid(page);
    await page.keyboard.press("Control+End");
    await expect(table.locator(":focus")).toHaveAttribute(
      "data-grid-row",
      "143"
    );
    await search.focus();
    await table.evaluate((element) => element.scrollTo({ top: 0 }));
    await expect.poll(countTabStops).toBe(1);

    await search.fill("Bern");
    await expect.poll(countTabStops).toBe(1);

    await search.fill("");
    await expect(search).toBeFocused();
    await expect.poll(countTabStops).toBe(1);
    await page.keyboard.press("Tab");
    await expect(table.locator(":focus")).toHaveAttribute(
      "data-grid-row",
      "143"
    );
  });

  test("keeps keyboard control when the focused row is scrolled away", async ({
    page,
  }) => {
    await openTable({ page, key: "table-wheel" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await table.evaluate((element) => element.scrollTo({ top: 4000 }));
    await expect(table.locator('[data-grid-row="1"]')).toHaveCount(0);

    await expect(table).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(table.locator(":focus")).toHaveAttribute("data-grid-row", "2");
  });

  test("keeps arrow keys working after clicking a header label that opens nothing", async ({
    page,
  }) => {
    await openTable({
      page,
      key: "table-static-labels",
      query: "?removeLabelsInteractivity=true",
    });
    const table = page.getByRole("grid", { name: "Table" });

    await table
      .getByRole("columnheader", { name: "Active since" })
      .getByText("Active since")
      .click();
    await page.keyboard.press("ArrowDown");

    await expect(table.locator(":focus")).toHaveAttribute("data-grid-row", "1");
  });

  test("doesn't scroll the list with arrow keys that hit an edge", async ({
    page,
  }) => {
    await openTable({ page, key: "table-edge-keys" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await table.evaluate((element) => element.scrollTo({ top: 400 }));
    await page.keyboard.press("ArrowUp");
    // Arrow keys scroll smoothly, so give a scroll time to happen.
    await page.waitForTimeout(1000);

    await expect(table.getByRole("columnheader").first()).toBeFocused();
    expect(await table.evaluate((element) => element.scrollTop)).toBe(400);
  });

  test("doesn't take focus back after the user clicked elsewhere", async ({
    page,
  }) => {
    await openTable({ page, key: "table-click-away" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expect(page.locator("body")).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ top: 4000 }));
    await expect(table.locator('[data-grid-row="1"]')).toHaveCount(0);

    await expect(page.locator("body")).toBeFocused();
  });

  test("moves between cells with arrow keys after a mouse click on a sort button", async ({
    page,
  }) => {
    await openTable({ page, key: "table-click-sort-arrows" });
    const table = page.getByRole("grid", { name: "Table" });

    await table.getByRole("button", { name: "Sort by Active since" }).click();
    await page.keyboard.press("ArrowDown");

    await expect(table.locator(":focus")).toHaveAttribute("data-grid-row", "1");
  });

  test("doesn't scroll the list with Home at the start of a row", async ({
    page,
  }) => {
    await openTable({ page, key: "table-home-edge" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await table.evaluate((element) => element.scrollTo({ top: 60 }));
    await page.keyboard.press("Home");
    // Arrow keys scroll smoothly, so give a scroll time to happen.
    await page.waitForTimeout(1000);

    expect(await table.evaluate((element) => element.scrollTop)).toBe(60);
  });

  test("hands focus back to the cell when its row scrolls back into view", async ({
    page,
  }) => {
    await openTable({ page, key: "table-scroll-back" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    const cell = table.locator('[data-grid-row="1"][data-grid-col="0"]');
    await table.evaluate((element) => element.scrollTo({ top: 4000 }));
    await expect(table).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ top: 0 }));

    await expect(cell).toBeFocused();
  });

  test("doesn't move the list while scrolling back toward a parked row", async ({
    page,
  }) => {
    await openTable({ page, key: "table-scroll-toward" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("ArrowDown");
    }
    await table.evaluate((element) => element.scrollTo({ top: 800 }));
    await expect(table).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ top: 300 }));
    await page.waitForTimeout(500);

    expect(await table.evaluate((element) => element.scrollTop)).toBe(300);
    await expect(table).toBeFocused();

    await table.evaluate((element) => element.scrollTo({ top: 220 }));
    await expect(
      table.locator('[data-grid-row="6"][data-grid-col="0"]')
    ).toBeFocused();
    await page.waitForTimeout(500);
    expect(await table.evaluate((element) => element.scrollTop)).toBe(220);
  });

  test("lets Tab leave the parked grid without scrolling to the remembered row", async ({
    page,
  }) => {
    await openTable({ page, key: "table-parked-tab" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("ArrowDown");
    }
    await table.evaluate((element) => element.scrollTo({ top: 800 }));
    await expect(table).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ top: 300 }));
    await expect(
      table.locator('[data-grid-row="6"][data-grid-col="0"]')
    ).toHaveAttribute("tabindex", "0");
    await page.keyboard.press("Tab");

    await expect(table.locator(":focus")).toHaveCount(0);
    await expect(table).not.toBeFocused();
    expect(await table.evaluate((element) => element.scrollTop)).toBe(300);
  });

  test("lets Shift+Tab leave the grid after a mouse click on a sort button", async ({
    page,
  }) => {
    await openTable({ page, key: "table-click-sort-back" });
    const table = page.getByRole("grid", { name: "Table" });

    await table.getByRole("button", { name: "Sort by Active since" }).click();
    await page.keyboard.press("Shift+Tab");

    await expect(table.locator(":focus")).toHaveCount(0);
    await expect(table).not.toBeFocused();
  });

  test("keeps its Tab stop after the compact view is switched on and off", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openTable({ page, key: "table-compact-toggle" });
    const table = page.getByRole("grid", { name: "Table" });
    const compactView = page.getByRole("checkbox", { name: "Compact view" });

    await compactView.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Control+End");
    await expect(table.locator(":focus")).toHaveAttribute(
      "data-grid-row",
      "143"
    );
    await compactView.check();
    await compactView.uncheck();
    await expect
      .poll(() =>
        page
          .getByRole("grid")
          .evaluate(
            (element) =>
              Number(element.tabIndex === 0) +
              element.querySelectorAll('[tabindex="0"]').length
          )
      )
      .toBe(1);
    await compactView.focus();
    await page.keyboard.press("Tab");

    await expect(page.getByRole("grid").locator(":focus")).toHaveAttribute(
      "data-grid-row",
      "143"
    );
  });

  test("scrolls a cell into view sideways when moving from the parked grid", async ({
    page,
  }) => {
    const config = structuredClone(forestFire);
    for (const field of Object.values(config.chartConfig.fields)) {
      Object.assign(field, { widthPercent: 70 });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await loadChartInLocalStorage(page, "table-parked-wide", config);
    await page.goto("/en/create/table-parked-wide");
    await page.waitForSelector('[data-chart-loaded="true"]', {
      timeout: 60_000,
    });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    await expect(table).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ left: 0 }));
    await page.keyboard.press("ArrowDown");

    const cell = table.locator('[data-grid-row="2"][data-grid-col="3"]');
    await expect(cell).toBeFocused();
    await expect(cell).toBeInViewport({ ratio: 0.99 });
  });

  test("doesn't scroll the list with arrow keys inside a header cell", async ({
    page,
  }) => {
    await openTable({ page, key: "table-header-mode-keys" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("PageDown");
    // Arrow keys scroll smoothly, so give a scroll time to happen.
    await page.waitForTimeout(1000);

    expect(await table.evaluate((element) => element.scrollTop)).toBe(0);

    const isPrevented = page.evaluate(
      () =>
        new Promise((resolve) =>
          window.addEventListener(
            "keydown",
            (event) => resolve(event.defaultPrevented),
            { once: true }
          )
        )
    );
    await page.keyboard.press("Control+ArrowRight");
    expect(await isPrevented).toBe(false);
  });

  test("remembers the column after jumping to a group row on screen", async ({
    page,
  }) => {
    await openTable({ page, key: "table-jump-group", groupBy: LEVEL_FIELD });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("Control+End");
    await expect(table.locator(":focus")).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    await page.keyboard.press("Control+Home");
    await page.keyboard.press("Control+End");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");

    await expect(table.locator(":focus")).toHaveAttribute("data-grid-col", "3");
  });

  test("continues from a group row clicked outside its button", async ({
    page,
  }) => {
    await openTable({ page, key: "table-click-group", groupBy: CANTON_FIELD });
    const table = page.getByRole("grid", { name: "Table" });

    await table.getByRole("button", { name: "Bern" }).click();
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    const group = table.getByRole("button", { name: "Geneva" });
    const row = Number(await group.getAttribute("data-grid-row"));
    const groupCell = group.locator("xpath=..");
    const { width } = (await groupCell.boundingBox())!;
    await groupCell.click({ position: { x: width - 20, y: 10 } });
    await page.keyboard.press("ArrowDown");

    await expect(table.locator(":focus")).toHaveAttribute(
      "data-grid-row",
      `${row + 1}`
    );
  });

  test("doesn't scroll the list with Space while focus waits on the grid", async ({
    page,
  }) => {
    await openTable({ page, key: "table-parked-space" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    await expect(table).toBeFocused();
    await page.keyboard.press(" ");
    // Space scrolls smoothly, so give a page scroll time to happen.
    await page.waitForTimeout(1000);

    expect(await table.evaluate((element) => element.scrollTop)).toBe(3000);
  });

  test("leaves focus alone when the list scrolls while the grid has focus from a mouse press", async ({
    page,
  }) => {
    await openTable({ page, key: "table-press-scroll" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("ArrowDown");
    }
    // A press on a cell's padding focuses the grid itself, as this does.
    await table.evaluate((element) => element.focus());
    await table.evaluate((element) => element.scrollBy({ top: 45 }));
    await page.waitForTimeout(300);

    await expect(table).toBeFocused();
  });

  test("stays in place when the window gives focus back to the parked grid", async ({
    page,
  }) => {
    await openTable({ page, key: "table-window-refocus" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("ArrowDown");
    }
    await table.evaluate((element) => element.scrollTo({ top: 0 }));
    await expect(table).toBeFocused();
    await table.evaluate((element) => {
      element.dispatchEvent(new FocusEvent("blur"));
      element.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      element.dispatchEvent(new FocusEvent("focus"));
      element.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    await page.waitForTimeout(300);

    expect(await table.evaluate((element) => element.scrollTop)).toBe(0);
    await expect(table).toBeFocused();
  });

  test("hands focus back only once the remembered cell is in view sideways too", async ({
    page,
  }) => {
    const config = structuredClone(forestFire);
    for (const field of Object.values(config.chartConfig.fields)) {
      Object.assign(field, { widthPercent: 70 });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await loadChartInLocalStorage(page, "table-parked-sideways", config);
    await page.goto("/en/create/table-parked-sideways");
    await page.waitForSelector('[data-chart-loaded="true"]', {
      timeout: 60_000,
    });
    const table = page.getByRole("grid", { name: "Table" });
    const cell = table.locator('[data-grid-row="1"][data-grid-col="3"]');

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await expect(cell).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    await expect(table).toBeFocused();
    await table.evaluate((element) => element.scrollTo({ left: 0 }));
    await table.evaluate((element) => element.scrollTo({ top: 0 }));
    await page.waitForTimeout(300);
    await expect(table).toBeFocused();

    await table.evaluate((element) =>
      element.scrollTo({ left: element.scrollWidth })
    );
    await expect(cell).toBeFocused();
  });

  test("doesn't scroll when the window gives focus back to a partly hidden cell", async ({
    page,
  }) => {
    await openTable({ page, key: "table-cell-refocus" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("ArrowDown");
    }
    const cell = table.locator(":focus");
    const scrollTop = await table.evaluate((element) => {
      element.scrollTo({ top: 180 });
      return element.scrollTop;
    });
    await expect(cell).toBeFocused();
    await cell.evaluate((element) => {
      element.dispatchEvent(new FocusEvent("blur"));
      element.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      element.dispatchEvent(new FocusEvent("focus"));
      element.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    await page.waitForTimeout(300);

    expect(await table.evaluate((element) => element.scrollTop)).toBe(
      scrollTop
    );
  });

  test("doesn't jump back with a key that doesn't move while the grid waits", async ({
    page,
  }) => {
    await openTable({ page, key: "table-parked-end" });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await table.evaluate((element) => element.scrollTo({ top: 3000 }));
    await expect(table).toBeFocused();
    await page.keyboard.press("End");
    await page.waitForTimeout(300);

    await expect(table).toBeFocused();
    expect(await table.evaluate((element) => element.scrollTop)).toBe(3000);
  });

  test("ends header interaction when the header cell itself is clicked", async ({
    page,
  }) => {
    await openTable({ page, key: "table-header-mode-click" });
    const table = page.getByRole("grid", { name: "Table" });
    const header = table.getByRole("columnheader", { name: /^Canton/ });

    await focusGrid(page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    const { width } = (await header.boundingBox())!;
    await header.click({ position: { x: width - 4, y: 4 } });
    await table.getByRole("button", { name: "Sort by Canton" }).click();
    await page.keyboard.press("ArrowDown");

    await expect(table.locator(":focus")).toHaveAttribute("data-grid-row", "1");
  });

  test("doesn't scroll the list when moving between header cells", async ({
    page,
  }) => {
    await openTable({ page, key: "table-header-scroll" });
    const table = page.getByRole("grid", { name: "Table" });

    await table.evaluate((element) => element.scrollTo({ top: 1500 }));
    await focusGrid(page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Home");
    await page.waitForTimeout(300);

    await expect(table.getByRole("columnheader").first()).toBeFocused();
    expect(await table.evaluate((element) => element.scrollTop)).toBe(1500);
  });

  test("renders and navigates a table with named column colors", async ({
    page,
  }) => {
    const config = structuredClone(forestFire);
    const fields = Object.values(config.chartConfig.fields);
    Object.assign(fields[0].columnStyle, { columnColor: "gold" });
    await loadChartInLocalStorage(page, "table-named-colors", config);
    await page.goto("/en/create/table-named-colors");
    await page.waitForSelector('[data-chart-loaded="true"]', {
      timeout: 60_000,
    });
    const table = page.getByRole("grid", { name: "Table" });

    await focusGrid(page);
    await page.keyboard.press("ArrowDown");

    await expect(table.getByRole("rowheader").first()).toBeFocused();
  });

  test("keeps focus on a group in the compact view when it is toggled", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openTable({ page, key: "table-compact", groupBy: CANTON_FIELD });
    await page.getByRole("checkbox", { name: "Compact view" }).check();
    const list = page.getByRole("region", { name: "Table" });
    const firstGroup = list.getByRole("button", { name: "Zurich" });

    await firstGroup.focus();
    await page.keyboard.press("Enter");

    await expect(firstGroup).toHaveAttribute("aria-expanded", "true");
    await expect(firstGroup).toBeFocused();
    await expect(list.getByRole("listitem").nth(1)).toContainText(
      "Warning region"
    );
  });

  test("announces the number of matching rows after searching", async ({
    page,
  }) => {
    await openTable({ page, key: "table-search" });

    await page.getByRole("textbox", { name: "Search table" }).fill("Bern");

    const total = page.getByText(/^Total number of (rows|lines):/);
    await expect(total).not.toHaveText(/: 143$/);
    const matches = (await total.textContent())!.match(/(\d+)$/)![1];
    await expect(
      page.getByRole("status").filter({ hasText: /matching/ })
    ).toHaveText(`${matches} matching rows`);
  });
});

const openTable = async ({
  page,
  key,
  groupBy,
  query = "",
}: {
  page: Page;
  key: string;
  groupBy?: string;
  query?: string;
}) => {
  const config = structuredClone(forestFire);

  if (groupBy) {
    const fields = config.chartConfig.fields as Record<
      string,
      { isGroup: boolean }
    >;
    fields[groupBy].isGroup = true;
  }

  await loadChartInLocalStorage(page, key, config);
  await page.goto(`/en/create/${key}${query}`);
  await page.waitForSelector('[data-chart-loaded="true"]', {
    timeout: 60_000,
  });
  await page.getByRole("grid", { name: "Table" }).waitFor();
};

const focusGrid = async (page: Page) => {
  await page.getByRole("textbox", { name: "Search table" }).focus();
  await page.keyboard.press("Tab");
};
