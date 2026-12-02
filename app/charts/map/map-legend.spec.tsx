import { ThemeProvider } from "@mui/material";
import { cleanup, render } from "@testing-library/react";
import { scaleSequential } from "d3-scale";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MapLegend } from "@/charts/map/map-legend";
import { MapState } from "@/charts/map/map-state";
import { ChartContext } from "@/charts/shared/chart-state";
import { InteractionProvider } from "@/charts/shared/use-interaction";
import { Observer } from "@/charts/shared/use-size";
import { NumericalColorField } from "@/config-types";
import { MapConfig } from "@/configurator";
import { Measure, Observation } from "@/domain/data";
import { getColorInterpolator } from "@/palettes";
import { theme } from "@/themes";
import { getFittingColorInterpolator } from "@/utils/color-palette-utils";

const captured = vi.hoisted(() => ({
  colorInterpolator: undefined as ((t: number) => string) | undefined,
}));

vi.mock("@/configurator/components/chart-controls/color-ramp", () => ({
  ColorRamp: ({
    colorInterpolator,
  }: {
    colorInterpolator: (t: number) => string;
  }) => {
    captured.colorInterpolator = colorInterpolator;
    return null;
  },
}));

const measure = {
  cubeIri: "cube",
  id: "cube/value",
  label: "Value",
  isNumerical: true,
  isKeyDimension: false,
  values: [],
  relatedLimitValues: [],
  limits: [],
  __typename: "NumericalMeasure",
} as unknown as Measure;

const data: Observation[] = [{ value: 0 }, { value: 100 }];

const renderLegend = (color: NumericalColorField) => {
  const interpolator = getFittingColorInterpolator(
    { color },
    getColorInterpolator
  );
  const scale = scaleSequential(interpolator).domain([0, 100]);
  const areaLayer = {
    data,
    dataDomain: [0, 100] as [number, number],
    getLabel: () => measure.label,
    colors: {
      type: "continuous" as const,
      paletteId: color.paletteId,
      component: measure,
      domain: [0, 100] as [number, number],
      scale,
      interpolationType: "linear" as const,
      getValue: (d: Observation) => (d.value as number | undefined) ?? null,
      getColor: () => [0, 0, 0],
      getFormattedError: null,
    },
  };
  const chartState = {
    chartType: "map",
    chartData: data,
    allData: data,
    bounds: {
      width: 400,
      height: 200,
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
      chartWidth: 400,
      chartHeight: 200,
      aspectRatio: 0.5,
    },
    features: {},
    showBaseLayer: false,
    locked: false,
    areaLayer,
    symbolLayer: undefined,
  } as unknown as MapState;

  captured.colorInterpolator = undefined;

  render(
    <ThemeProvider theme={theme}>
      <Observer>
        <InteractionProvider>
          <ChartContext.Provider value={chartState}>
            <MapLegend
              chartConfig={{} as MapConfig}
              observations={[]}
              limits={[]}
            />
          </ChartContext.Provider>
        </InteractionProvider>
      </Observer>
    </ThemeProvider>
  );

  return {
    legendInterpolator: captured.colorInterpolator as
      | ((t: number) => string)
      | undefined,
    mapInterpolator: scale.interpolator(),
  };
};

describe("MapLegend continuous colors", () => {
  afterEach(() => {
    cleanup();
  });

  it("uses custom sequential colors instead of the named palette", () => {
    const { legendInterpolator, mapInterpolator } = renderLegend({
      type: "numerical",
      componentId: measure.id,
      paletteId: "blues",
      paletteType: "sequential",
      colors: ["#1D4ED8", "#BFDBFE"],
      scaleType: "continuous",
      interpolationType: "linear",
      opacity: 1,
    });

    expect(legendInterpolator).toBeDefined();
    expect(legendInterpolator!(0)).toBe("rgb(191, 219, 254)");
    expect(legendInterpolator!(1)).toBe("rgb(29, 78, 216)");
    expect(legendInterpolator!(0)).toBe(mapInterpolator(0));
    expect(legendInterpolator!(1)).toBe(mapInterpolator(1));
  });

  it("uses custom diverging colors instead of falling back to oranges", () => {
    const { legendInterpolator, mapInterpolator } = renderLegend({
      type: "numerical",
      componentId: measure.id,
      paletteId: "custom-diverging",
      paletteType: "diverging",
      colors: ["#ff0000", "#00ff00", "#0000ff"],
      scaleType: "continuous",
      interpolationType: "linear",
      opacity: 1,
    });

    expect(legendInterpolator).toBeDefined();
    expect(legendInterpolator!(0)).toBe("rgb(0, 255, 0)");
    expect(legendInterpolator!(0.5)).toBe("rgb(0, 0, 255)");
    expect(legendInterpolator!(1)).toBe("rgb(255, 0, 0)");
    expect(legendInterpolator!(0)).toBe(mapInterpolator(0));
  });

  it("keeps the clamped built-in sequential palette", () => {
    const { legendInterpolator } = renderLegend({
      type: "numerical",
      componentId: measure.id,
      paletteId: "blues",
      scaleType: "continuous",
      interpolationType: "linear",
      opacity: 1,
    });

    const builtIn = getColorInterpolator("blues");

    expect(legendInterpolator).toBeDefined();
    expect(legendInterpolator!(0)).toBe(builtIn(0));
    expect(legendInterpolator!(1)).toBe(builtIn(1));
    expect(legendInterpolator!(0)).toBe("rgb(207, 225, 242)");
  });
});
