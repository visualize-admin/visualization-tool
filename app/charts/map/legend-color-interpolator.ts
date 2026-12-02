import { ScaleSequential } from "d3-scale";

type ContinuousLegendColors = {
  paletteId: string;
  scale: unknown;
};

/**
 * Returns the color interpolator used to render a continuous map legend.
 * It has to match the interpolator used to paint the map, which is derived
 * from the chart state's color scale.
 */
export const getLegendColorInterpolator = (
  colors: ContinuousLegendColors
): ((t: number) => string) => {
  return (colors.scale as ScaleSequential<string>).interpolator();
};
