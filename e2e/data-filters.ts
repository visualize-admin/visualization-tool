import { expect, Locator, Page } from "@playwright/test";

export const getStorageKey = (key: string) => {
  return `vizualize-configurator-state:${key}`;
};

export const getDataFilters = (page: Page) => {
  return page.getByTestId("published-chart-interactive-filters");
};

export const waitUntilEnabled = async (locator: Locator) => {
  await expect(locator).not.toHaveAttribute("aria-disabled", "true", {
    timeout: 60_000,
  });
};

export const waitForChart = async (page: Page) => {
  await page.waitForSelector('[data-chart-loaded="true"]', {
    timeout: 120_000,
  });
};

export const openWithDataFilters = async ({
  page,
  config,
  mode,
  locale = "en",
}: {
  page: Page;
  config: object;
  mode: "single" | "multi";
  locale?: "en" | "de";
}) => {
  const key = `data-filters-${mode}-${Math.random().toString(36).slice(2)}`;
  await page.goto(`/${locale}`);
  await page.evaluate(
    ([k, v]) => localStorage.setItem(k, v),
    [getStorageKey(key), JSON.stringify(config)]
  );
  await page.goto(`/${locale}/create/${key}`);
  await waitForChart(page);
  await showDataFilters({ page, filterType: mode });
};

export const showDataFilters = async ({
  page,
  filterType,
  names,
}: {
  page: Page;
  filterType: "single" | "multi";
  names?: string[];
}) => {
  const key = new URL(page.url()).pathname.split("/").pop()!;
  await page.evaluate(
    ({ storageKey, filterType, names }) => {
      const state = JSON.parse(localStorage.getItem(storageKey)!);
      const chartConfig = state.chartConfigs[0];
      const cubeFilters = chartConfig.cubes[0].filters;
      const ids = names
        ? names.map(
            (name) =>
              Object.keys(chartConfig.fields).find((id) =>
                id.endsWith(`/${name}`)
              )!
          )
        : Object.keys(cubeFilters).filter(
            (id) => cubeFilters[id].type !== "range"
          );
      delete chartConfig.activeField;
      chartConfig.interactiveFiltersConfig.dataFilters = {
        ...chartConfig.interactiveFiltersConfig.dataFilters,
        active: true,
        componentIds: ids,
        filterTypes: Object.fromEntries(ids.map((id) => [id, filterType])),
        defaultOpen: true,
      };
      localStorage.setItem(storageKey, JSON.stringify(state));
    },
    { storageKey: getStorageKey(key), filterType, names }
  );
  await page.reload();
  await waitForChart(page);
  await getDataFilters(page).waitFor();
};
