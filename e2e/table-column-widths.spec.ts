import { Locator, Page } from "@playwright/test";

import { loadChartInLocalStorage } from "./charts-utils";
import { setup } from "./common";
import forestFire from "./fixtures/forest-fire-danger-chart-config.json";
import { getFirstColumnShare } from "./table-columns";

const { expect, test } = setup();

const REGION =
  "https://environment.ld.admin.ch/foen/gefahren-waldbrand-warnung/region";

test.describe("Table column widths", () => {
  test("a narrow column cuts off its text and shows it in full on hover", async ({
    page,
  }) => {
    const table = await openRegionColumn({ page, key: "table-width-cut" });
    await selectWidth({ page, width: "10%" });

    await expect.poll(() => getRowHeights(table)).toEqual([40]);

    await page.keyboard.press("Escape");
    const cell = await findCutOffCell(table);
    await cell.hover();

    await expect(page.getByRole("tooltip")).toHaveText([
      (await cell.textContent()) ?? "",
    ]);
  });

  for (const viewportWidth of [1280, 1920]) {
    test(`a narrow column can wrap its text over taller rows at ${viewportWidth}px`, async ({
      page,
    }) => {
      const bold = viewportWidth === 1920;
      const table = await openRegionColumn({
        page,
        key: `table-width-wrap-${viewportWidth}`,
        viewportWidth,
        bold,
      });
      await selectWidth({ page, width: "10%" });
      await page.getByRole("checkbox", { name: "Wrap long text" }).check();

      await expect
        .poll(async () => Math.max(...(await getRowHeights(table))))
        .toBeGreaterThan(40);
      expect(await getMaxTextLines(table)).toBeGreaterThan(1);
      expect(await getMisfittingRows(table)).toEqual([]);
      expect(await getRegionFontWeight(table)).toBe(bold ? "700" : "400");
      expect(await getFirstColumnShare(table)).toBeCloseTo(0.1, 3);

      await page.getByRole("checkbox", { name: "Wrap long text" }).uncheck();
      await expect.poll(() => getRowHeights(table)).toEqual([40]);
    });
  }

  test("a wide column that overflows the table keeps headers over their cells", async ({
    page,
  }) => {
    const table = await openRegionColumn({ page, key: "table-width-wide" });
    await selectWidth({ page, width: "80%" });

    await expect
      .poll(() => table.evaluate((e) => e.scrollWidth > e.clientWidth))
      .toBe(true);
    expect(await getMisalignedHeaders(table)).toEqual([]);
  });

  test("a focused cell keeps focus when a resize lets its column fit", async ({
    page,
  }) => {
    const config = structuredClone(forestFire);
    Object.assign(config.chartConfig.fields[REGION], { widthPercent: 15 });
    await page.setViewportSize({ width: 1920, height: 900 });
    await loadChartInLocalStorage(page, "table-width-resize", config);
    await page.goto("/en/create/table-width-resize");
    await page.waitForSelector('[data-chart-loaded="true"]', {
      timeout: 60_000,
    });
    const table = page.getByRole("grid", { name: "Table" });
    await page.getByRole("textbox", { name: "Search table" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowDown");
    const cell = table.getByRole("rowheader").first();
    await expect(cell.locator("[data-cell-text]")).toHaveCount(1);
    await expect(cell).toBeFocused();

    await page.setViewportSize({ width: 2560, height: 900 });

    await expect(cell.locator("[data-cell-text]")).toHaveCount(0);
    await expect(cell).toBeFocused();
  });

  test("a cut-off header label without a metadata link shows its full name", async ({
    page,
  }) => {
    const config = structuredClone(forestFire);
    Object.assign(config.chartConfig.fields[REGION], { widthPercent: 8 });
    await page.setViewportSize({ width: 1280, height: 900 });
    await loadChartInLocalStorage(page, "table-width-static-label", config);
    await page.goto(
      "/en/create/table-width-static-label?removeLabelsInteractivity=true"
    );
    await page.waitForSelector('[data-chart-loaded="true"]', {
      timeout: 60_000,
    });
    const header = page
      .getByRole("grid", { name: "Table" })
      .getByRole("columnheader", { name: "Warning region" });

    await header.hover();

    await expect(page.getByRole("tooltip")).toHaveText("Warning region");
  });

  test("a cut-off header and cell show their full text on keyboard focus", async ({
    page,
  }) => {
    const table = await openRegionColumn({ page, key: "table-width-keyboard" });
    await selectWidth({ page, width: "10%" });
    await page.keyboard.press("Escape");

    await page.getByRole("textbox", { name: "Search table" }).focus();
    await page.keyboard.press("Tab");
    await expect(
      table.getByRole("columnheader", { name: "Warning region" })
    ).toBeFocused();
    await expect(page.getByRole("tooltip")).toHaveText("Warning region");

    await page.keyboard.press("ArrowDown");
    const cell = table.getByRole("rowheader").first();
    await expect(cell).toBeFocused();
    await expect(page.getByRole("tooltip")).toHaveText([
      (await cell.textContent()) ?? "",
    ]);
  });
});

const openRegionColumn = async ({
  page,
  key,
  viewportWidth = 1280,
  bold = false,
}: {
  page: Page;
  key: string;
  viewportWidth?: number;
  bold?: boolean;
}) => {
  await page.setViewportSize({ width: viewportWidth, height: 900 });
  await loadChartInLocalStorage(
    page,
    key,
    bold ? withBoldRegion(forestFire) : forestFire
  );
  await page.goto(`/en/create/${key}`);
  await page.waitForSelector('[data-chart-loaded="true"]', {
    timeout: 60_000,
  });
  await page.getByRole("tab", { name: "Warning region" }).click();

  return page.getByRole("grid", { name: "Table", includeHidden: true });
};

const selectWidth = async ({ page, width }: { page: Page; width: string }) => {
  await page.getByRole("combobox", { name: "Column width" }).click();
  await page.getByRole("option", { name: width, exact: true }).click();
};

const getRowHeights = async (table: Locator) => {
  const heights = await table
    .getByRole("row", { includeHidden: true })
    .evaluateAll((rows) =>
      rows.slice(1).map((row) => row.getBoundingClientRect().height)
    );

  return [...new Set(heights)];
};

const findCutOffCell = async (table: Locator) => {
  const index = await table.getByRole("rowheader").evaluateAll((cells) =>
    cells.findIndex((cell) => {
      const text = cell.querySelector("span");

      return !!text && text.scrollWidth > text.clientWidth;
    })
  );
  expect(index).toBeGreaterThanOrEqual(0);

  return table.getByRole("rowheader").nth(index).locator("span").first();
};

const getMaxTextLines = (table: Locator) => {
  return table
    .getByRole("rowheader", { includeHidden: true })
    .evaluateAll((cells) =>
      Math.max(
        ...cells.map((cell) => {
          const text = cell.querySelector("span");

          return text
            ? Math.round(
                text.clientHeight /
                  parseFloat(getComputedStyle(text).lineHeight)
              )
            : 0;
        })
      )
    );
};

const getMisfittingRows = (table: Locator) => {
  return table.getByRole("row", { includeHidden: true }).evaluateAll((rows) =>
    rows.slice(1).flatMap((row) => {
      const text = row.querySelector("[role=rowheader] span");

      if (!text) {
        return [];
      }

      const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
      const lines = Math.min(3, Math.round(text.scrollHeight / lineHeight));
      const expected = Math.max(40, lines * lineHeight + 16);
      const height = row.getBoundingClientRect().height;

      return height === expected ? [] : [`${text.textContent}: ${height}`];
    })
  );
};

const withBoldRegion = (config: typeof forestFire) => {
  const region = config.chartConfig.fields[REGION];

  return {
    ...config,
    chartConfig: {
      ...config.chartConfig,
      fields: {
        ...config.chartConfig.fields,
        [REGION]: {
          ...region,
          columnStyle: { ...region.columnStyle, textStyle: "bold" },
        },
      },
    },
  };
};

const getMisalignedHeaders = (table: Locator) => {
  return table.evaluate((element) => {
    const headers = [...element.querySelectorAll("[role=columnheader]")];
    const cells = [
      ...(element.querySelectorAll("[role=row]")[1]?.children ?? []),
    ];

    return headers.flatMap((header, i) => {
      const headerBox = header.getBoundingClientRect();
      const cellBox = cells[i]?.getBoundingClientRect();

      return cellBox &&
        Math.abs(headerBox.left - cellBox.left) < 1 &&
        Math.abs(headerBox.width - cellBox.width) < 1
        ? []
        : [header.textContent];
    });
  });
};

const getRegionFontWeight = (table: Locator) => {
  return table
    .getByRole("rowheader", { includeHidden: true })
    .first()
    .evaluate(
      (cell) => getComputedStyle(cell.querySelector("span")!).fontWeight
    );
};
