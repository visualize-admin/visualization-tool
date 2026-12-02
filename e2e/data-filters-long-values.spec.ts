import { Locator, Page } from "@playwright/test";

import { setup } from "./common";
import {
  getDataFilters,
  openWithDataFilters,
  waitUntilEnabled,
} from "./data-filters";
import publicSpending from "./fixtures/offentliche-ausgaben-chart-config.json";

const { expect, test } = setup();

const NARROW_SCREEN = { width: 320, height: 640 };
const NARROW_TALL_SCREEN = { width: 320, height: 900 };
const LONG_FUNCTION = "Freizeitgestaltung, Sport, Kultur und Religion";

test("interactive filters show long values in full", async ({ page }) => {
  test.setTimeout(180_000);
  await openWithDataFilters({
    page,
    config: publicSpending,
    mode: "single",
    locale: "de",
  });

  const select = getFunctionSelect(page);
  await waitUntilEnabled(select);
  const field = (await select.boundingBox())!;

  await select.click();
  const option = page.getByRole("option", { name: LONG_FUNCTION });
  await expect(option).toBeVisible();
  expect(await isCut(option)).toBe(false);
  const optionBox = (await option.boundingBox())!;
  expect(Math.abs(optionBox.x - field.x)).toBeLessThanOrEqual(1);
  expect(optionBox.y).toBeGreaterThanOrEqual(field.y + field.height);
  await option.click();

  await expect(select).toHaveText(LONG_FUNCTION);
  await waitUntilEnabled(getFunctionSelect(page));
  expect((await select.boundingBox())!.height).toBe(field.height);

  await page.setViewportSize(NARROW_TALL_SCREEN);
  await select.scrollIntoViewIfNeeded();
  expect(await isCut(select)).toBe(true);

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(select).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText(LONG_FUNCTION);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
  await expect(select).toBeFocused();

  await page.mouse.move(0, 0);
  await select.hover();
  await expect(page.getByRole("tooltip")).toHaveText(LONG_FUNCTION);
  const center = await getCenter(select);
  await select.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("tooltip", { includeHidden: true })).toBeHidden();

  await page.mouse.click(center.x, center.y);
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(async () => {
    await page.mouse.move(center.x + 4, center.y);
    await page.mouse.move(center.x, center.y);
    await expect(page.getByRole("tooltip")).toHaveText(LONG_FUNCTION, {
      timeout: 1_000,
    });
  }).toPass({ timeout: 10_000 });

  await select.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.mouse.click(1, 1);
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(select).toBeFocused();
  await page.waitForTimeout(500);
  await expect(page.getByRole("tooltip", { includeHidden: true })).toBeHidden();
});

test("a multi select with many options stays usable on a narrow screen", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize(NARROW_SCREEN);
  await openWithDataFilters({ page, config: publicSpending, mode: "multi" });

  const select = getDataFilters(page).getByRole("combobox", {
    name: "Country",
  });
  await waitUntilEnabled(select);
  await select.scrollIntoViewIfNeeded();

  await select.focus();
  await page.keyboard.press("ArrowDown");
  const option = page.getByRole("option").nth(1);
  await option.click();

  await expect(option).toHaveAttribute("aria-selected", "true");
  const field = (await select.boundingBox())!;
  const list = (await page.getByRole("listbox").boundingBox())!;
  expect(
    list.y + list.height <= field.y || list.y >= field.y + field.height
  ).toBe(true);
});

const getFunctionSelect = (page: Page) => {
  return getDataFilters(page).getByRole("combobox", {
    name: "Classification of the functions of government",
  });
};

const getCenter = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const isCut = (locator: Locator) => {
  return locator.evaluate(
    (element) => element.scrollWidth > element.clientWidth
  );
};
