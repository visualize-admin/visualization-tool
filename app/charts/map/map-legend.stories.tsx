import { Box, Typography } from "@mui/material";
import { Meta, StoryObj } from "@storybook/react";
import { scaleSequential } from "d3-scale";

import { getLegendColorInterpolator } from "@/charts/map/legend-color-interpolator";
import { NumericalColorField } from "@/config-types";
import { Measure } from "@/domain/data";
import { getColorInterpolator } from "@/palettes";
import { getFittingColorInterpolator } from "@/utils/color-palette-utils";

const meta: Meta = {
  title: "charts / Map / MapLegend",
};

export default meta;
type Story = StoryObj;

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

const Ramp = ({
  colorInterpolator,
}: {
  colorInterpolator: (t: number) => string;
}) => {
  const steps = 32;
  const stops = Array.from({ length: steps + 1 }, (_, i) =>
    colorInterpolator(i / steps)
  );

  return (
    <div
      style={{
        width: 204,
        height: 10,
        background: `linear-gradient(to right, ${stops.join(", ")})`,
      }}
    />
  );
};

const LegendStory = ({ color }: { color: NumericalColorField }) => {
  const mapInterpolator = getFittingColorInterpolator(
    { color },
    getColorInterpolator
  );
  const scale = scaleSequential(mapInterpolator).domain([0, 100]);
  const legendInterpolator = getLegendColorInterpolator({
    paletteId: color.paletteId,
    scale,
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, p: 4 }}>
      <Box>
        <Typography variant="caption">
          Map fill (areaLayer.colors.scale)
        </Typography>
        <Ramp colorInterpolator={scale.interpolator()} />
      </Box>
      <Box>
        <Typography variant="caption">Continuous legend</Typography>
        <Ramp colorInterpolator={legendInterpolator} />
      </Box>
    </Box>
  );
};

export const CustomSequentialColors: Story = {
  render: () => (
    <LegendStory
      color={{
        type: "numerical",
        componentId: measure.id,
        paletteId: "blues",
        paletteType: "sequential",
        colors: ["#1D4ED8", "#BFDBFE"],
        scaleType: "continuous",
        interpolationType: "linear",
        opacity: 1,
      }}
    />
  ),
};

export const CustomDivergingColors: Story = {
  render: () => (
    <LegendStory
      color={{
        type: "numerical",
        componentId: measure.id,
        paletteId: "custom-diverging",
        paletteType: "diverging",
        colors: ["#ff0000", "#00ff00", "#0000ff"],
        scaleType: "continuous",
        interpolationType: "linear",
        opacity: 1,
      }}
    />
  ),
};

export const BuiltInPalette: Story = {
  render: () => (
    <LegendStory
      color={{
        type: "numerical",
        componentId: measure.id,
        paletteId: "blues",
        scaleType: "continuous",
        interpolationType: "linear",
        opacity: 1,
      }}
    />
  ),
};
