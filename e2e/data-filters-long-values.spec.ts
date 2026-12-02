import { Locator, Page } from "@playwright/test";

import { Actions } from "./actions";
import { setup } from "./common";
import {
  getDataFilters,
  showDataFilters,
  waitForChart,
  waitUntilEnabled,
} from "./data-filters";

const { expect, test } = setup();

const POPULAR_INITIATIVES =
  "https://politics.ld.admin.ch/political-rights/popular-initiative/1";

test("interactive filters show long values in full", async ({
  page,
  actions,
}) => {
  test.setTimeout(240_000);
  await openPopularInitiativesTable({ page, actions });
  await showDataFilters({
    page,
    filterType: "single",
    names: ["form", "status", "phase"],
  });

  const select = getDataFilters(page).getByRole("combobox", { name: "Form" });
  await waitUntilEnabled(select);
  const field = (await select.boundingBox())!;

  await select.click();
  const option = page.getByRole("option", { name: /specific draft/ }).first();
  await expect(option).toBeVisible();
  await expectNoHiddenText(option);
  const optionBox = (await option.boundingBox())!;
  expect(Math.abs(optionBox.x - field.x)).toBeLessThanOrEqual(1);
  expect(optionBox.y).toBeGreaterThanOrEqual(field.y + field.height);
  const label = (await option.textContent())!;
  await option.click();

  await expect(select).toHaveText(label);
  expect((await select.boundingBox())!.height).toBe(field.height);

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(select).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText(label);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
  await expect(select).toBeFocused();

  await page.mouse.move(0, 0);
  await select.hover();
  await expect(page.getByRole("tooltip")).toHaveText(label);
  await select.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("tooltip", { includeHidden: true })).toBeHidden();

  await page.mouse.click(1, 1);
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(select).toBeFocused();
  await page.waitForTimeout(500);
  await expect(page.getByRole("tooltip", { includeHidden: true })).toBeHidden();
});

test("a multi select with many options stays usable on a narrow screen", async ({
  page,
  actions,
}) => {
  test.setTimeout(240_000);
  await openPopularInitiativesTable({ page, actions });
  await showDataFilters({ page, filterType: "multi", names: ["titel"] });
  await page.setViewportSize({ width: 320, height: 640 });

  const select = getDataFilters(page).getByRole("combobox", { name: "Title" });
  await waitUntilEnabled(select);
  await select.scrollIntoViewIfNeeded();

  await select.click();
  const option = page.getByRole("option").nth(1);
  await option.click();

  await expect(option).toHaveAttribute("aria-selected", "true");
  const field = (await select.boundingBox())!;
  const list = (await page.getByRole("listbox").boundingBox())!;
  expect(
    list.y + list.height <= field.y || list.y >= field.y + field.height
  ).toBe(true);
});

const openPopularInitiativesTable = async ({
  page,
  actions,
}: {
  page: Page;
  actions: Actions;
}) => {
  await actions.chart.createFrom({
    iri: POPULAR_INITIATIVES,
    dataSource: "Prod",
  });
  await actions.editor.changeRegularChartType("Table");
  await waitForChart(page);
};

const expectNoHiddenText = async (locator: Locator) => {
  expect(
    await locator.evaluate(
      (element) => element.scrollWidth <= element.clientWidth
    )
  ).toBe(true);
};
