import { Box, Theme } from "@mui/material";
import { makeStyles } from "@mui/styles";
import { hcl } from "d3-color";
import { ScaleLinear } from "d3-scale";
import { MouseEvent } from "react";
import { Cell } from "react-table";

import { useChartState } from "@/charts/shared/chart-state";
import { BAR_CELL_PADDING } from "@/charts/table/constants";
import { GridFocusProps } from "@/charts/table/grid-navigation";
import {
  LinkedCellWrapper,
  useCellHref,
} from "@/charts/table/linked-cell-wrapper";
import { ColumnMeta, TableChartState } from "@/charts/table/table-state";
import { Tag } from "@/charts/table/tag";
import { TextCellContent } from "@/charts/table/text-cell-content";
import { Flex } from "@/components/flex";
import { OverflowTooltip } from "@/components/overflow-tooltip";
import { Observation } from "@/domain/data";
import { getFocusOutlineOnFill } from "@/themes/focus";

const CELL_TEXT_SELECTOR = "[data-cell-text]";

const useStyles = makeStyles((theme: Theme) => ({
  heatmapCell: {
    alignItems: "center",
    justifyContent: "flex-end",
    textAlign: "right",
    padding: `0 ${theme.spacing(3)}`,
  },
  defaultCell: {
    alignItems: "center",
    paddingLeft: 0,
    "&:first-of-type": {
      paddingLeft: 0,
    },
    "&:last-of-type": {
      paddingRight: 0,
    },
  },
  barBackground: {
    position: "absolute",
    top: "-2px",
    width: "1px",
    height: 22,
    backgroundColor: theme.palette.grey[700],
  },
  barForeground: {
    position: "absolute",
    top: 0,
    height: 18,
  },
}));

export const CellDesktop = ({
  cell,
  columnMeta,
  isRowHeader,
  lineClamp,
  focusProps,
}: {
  cell: Cell<Observation>;
  columnMeta: ColumnMeta;
  isRowHeader: boolean;
  lineClamp: number;
  focusProps: GridFocusProps;
}) => {
  const {
    columnComponentType,
    textStyle,
    textColor,
    columnColor,
    barColorPositive,
    barColorNegative,
    barColorBackground,
    barShowBackground,
  } = columnMeta;
  const classes = useStyles();
  const { links, textOverflows } = useChartState() as TableChartState;
  const href = useCellHref({ cell, columnMeta, links });
  const cellProps = {
    ...cell.getCellProps(),
    ...(href ? { onClick: focusLinkFromPadding } : focusProps),
    role: isRowHeader ? "rowheader" : "gridcell",
  };
  const linkProps = { href, focusProps };

  switch (columnMeta.type) {
    case "text":
      const textContent = columnMeta.formatter(cell);
      const textOverflow = textOverflows[columnMeta.slugifiedId];

      const textCell = (
        <Flex
          {...cellProps}
          sx={{
            alignItems: "center",
            justifyContent:
              columnComponentType === "NumericalMeasure"
                ? "flex-end"
                : "flex-start",
            color: textColor,
            backgroundColor: columnColor,
            fontWeight: textStyle,
            px: 3,
            ...(columnColor &&
              textColor &&
              getFocusOutlineOnFill({
                fill: columnColor,
                fallback: textColor,
              })),
          }}
        >
          <LinkedCellWrapper {...linkProps}>
            <TextCellContent
              text={textContent}
              textOverflow={textOverflow}
              lineClamp={lineClamp}
            />
          </LinkedCellWrapper>
        </Flex>
      );

      return (
        <OverflowTooltip
          arrow
          title={textContent}
          overflowSelector={CELL_TEXT_SELECTOR}
        >
          {textCell}
        </OverflowTooltip>
      );
    case "category":
      const { colorScale: cColorScale } = columnMeta;
      const categoryText = columnMeta.formatter(cell);
      const categoryOverflow = textOverflows[columnMeta.slugifiedId];
      const categoryCell = (
        <Flex
          {...cellProps}
          sx={{ alignItems: "center", fontWeight: textStyle, pl: 1, pr: 3 }}
        >
          <LinkedCellWrapper {...linkProps}>
            <Tag
              tagColor={cColorScale(cell.value)}
              noWrap={categoryOverflow !== "visible"}
              data-cell-text
            >
              {categoryText}
            </Tag>
          </LinkedCellWrapper>
        </Flex>
      );

      return (
        <OverflowTooltip
          arrow
          title={categoryText}
          overflowSelector={CELL_TEXT_SELECTOR}
        >
          {categoryCell}
        </OverflowTooltip>
      );
    case "heatmap":
      const { colorScale: hColorScale } = columnMeta;
      const isNull = cell.value === null;
      const heatmapFill = isNull ? undefined : hColorScale(cell.value);
      const heatmapText =
        heatmapFill && hcl(heatmapFill).l < 55 ? "#fff" : "#000";
      return (
        <Flex
          className={classes.heatmapCell}
          sx={{
            color: isNull ? textColor : heatmapText,
            backgroundColor: heatmapFill ?? "grey.100",
            fontWeight: textStyle,
            ...(heatmapFill &&
              getFocusOutlineOnFill({
                fill: heatmapFill,
                fallback: heatmapText,
              })),
          }}
          {...cellProps}
        >
          <LinkedCellWrapper {...linkProps}>
            {columnMeta.formatter(cell)}
          </LinkedCellWrapper>
        </Flex>
      );
    case "bar":
      const { widthScale } = columnMeta;
      return (
        <Flex
          sx={{
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "flex-end",
            // Padding is a constant accounted for in the
            // widthScale domain (see table state).
            px: `${BAR_CELL_PADDING}px`,
          }}
          {...cellProps}
        >
          <LinkedCellWrapper {...linkProps}>
            <Box>{columnMeta.formatter(cell)}</Box>
            {cell.value !== null && widthScale && (
              <Box
                sx={{
                  width: widthScale.range()[1],
                  height: 18,
                  position: "relative",
                  backgroundColor: barShowBackground
                    ? barColorBackground
                    : "grey.100",
                }}
              >
                <Box
                  className={classes.barForeground}
                  sx={{
                    left: `${getBarLeftOffset(cell.value, widthScale)}px`,
                    width: `${getBarWidth(cell.value, widthScale)}px`,
                    backgroundColor:
                      cell.value > 0 ? barColorPositive : barColorNegative,
                  }}
                />
                <Box
                  className={classes.barBackground}
                  sx={{
                    left: `${
                      cell.value < 0
                        ? widthScale(0)
                        : getBarLeftOffset(cell.value, widthScale)
                    }px`,
                  }}
                />
              </Box>
            )}
          </LinkedCellWrapper>
        </Flex>
      );
    default:
      return (
        <Flex
          className={classes.defaultCell}
          sx={{
            justifyContent:
              columnComponentType === "NumericalMeasure"
                ? "flex-end"
                : "flex-start",
            textAlign:
              columnComponentType === "NumericalMeasure" ? "right" : "left",
            color: textColor,
            backgroundColor: columnColor,
            fontWeight: textStyle,
          }}
          {...cellProps}
        >
          <LinkedCellWrapper {...linkProps}>
            {columnMeta.formatter(cell)}
          </LinkedCellWrapper>
        </Flex>
      );
  }
};

export const getBarLeftOffset = (
  v: number,
  scale: ScaleLinear<number, number>
): number => {
  if (v >= 0) {
    return scale(Math.max(scale.domain()[0], 0));
  } else if (v < 0) {
    return scale(v);
  } else {
    return scale(Math.max(scale.domain()[0], 0));
  }
};

export const getBarWidth = (
  v: number,
  scale: ScaleLinear<number, number>
): number => {
  if (v >= 0) {
    return scale(v) - scale(Math.max(scale.domain()[0], 0));
  } else if (v < 0) {
    return scale(Math.abs(v)) - scale(0);
  } else {
    return scale(v) - scale(0);
  }
};

const focusLinkFromPadding = (event: MouseEvent<HTMLElement>) => {
  const link = event.currentTarget.querySelector<HTMLElement>("a[href]");

  if (link && !link.contains(event.target as Node)) {
    link.focus({ preventScroll: true });
  }
};
