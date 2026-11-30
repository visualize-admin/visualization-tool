import { loadChartInLocalStorage } from "./charts-utils";
import { addClassicScrollbars } from "./classic-scrollbars";
import { setup } from "./common";
import forestFire from "./fixtures/forest-fire-danger-chart-config.json";
import { getFirstColumnShare } from "./table-columns";

const { expect, test } = setup();

const REGION =
  "https://environment.ld.admin.ch/foen/gefahren-waldbrand-warnung/region";
const VALID_FROM = "http://schema.org/validFrom";
const CANTON =
  "https://environment.ld.admin.ch/foen/gefahren-waldbrand-warnung/canton";
const LEVEL =
  "https://environment.ld.admin.ch/foen/gefahren-waldbrand-warnung/level";

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

for (const viewportWidth of [1280, 1281]) {
  test(`table columns adding up to 100% fit next to a classic vertical scrollbar at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 });
    await addClassicScrollbars(page);
    await loadChartInLocalStorage(
      page,
      `table-width-halves-${viewportWidth}`,
      withHalves()
    );
    await page.goto(`/en/create/table-width-halves-${viewportWidth}`);
    await page.waitForSelector('[data-chart-loaded="true"]', {
      timeout: 60_000,
    });
    const table = page.getByRole("table", { name: "Table" });

    await expect
      .poll(() =>
        table.evaluate((element) => ({
          verticalScrollbar: element.offsetWidth - element.clientWidth > 0,
          horizontalOverflow: element.scrollWidth > element.clientWidth,
        }))
      )
      .toEqual({ verticalScrollbar: true, horizontalOverflow: false });
    expect(await getFirstColumnShare(table)).toBeCloseTo(0.5, 2);
  });
}

const withHalves = () => {
  const { fields } = forestFire.chartConfig;

  return {
    ...forestFire,
    chartConfig: {
      ...forestFire.chartConfig,
      fields: {
        [REGION]: { ...fields[REGION], widthPercent: 50 },
        [VALID_FROM]: { ...fields[VALID_FROM], widthPercent: 50 },
        [CANTON]: { ...fields[CANTON], isHidden: true },
        [LEVEL]: { ...fields[LEVEL], isHidden: true },
      },
    },
  };
};
