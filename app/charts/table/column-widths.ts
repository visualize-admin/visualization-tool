import { LIMITED_COLUMN_WIDTH } from "@/charts/table/constants";
import { ColumnStyle } from "@/config-types";

export type TextOverflow = "visible" | "truncate" | "wrap";

type ColumnWidthInput = {
  naturalWidth: number;
  canBeWidthLimited: boolean;
  widthPercent?: number;
  wrapText: boolean;
};

const MIN_PERCENT_COLUMN_WIDTH = 80;

export const columnCanBeWidthLimited = (columnType: ColumnStyle["type"]) => {
  switch (columnType) {
    case "text":
    case "category":
      return true;
    case "heatmap":
    case "bar":
      return false;
    default:
      const _exhaustiveCheck: never = columnType;
      return _exhaustiveCheck;
  }
};

export const columnCanWrapText = (columnType: ColumnStyle["type"]) => {
  switch (columnType) {
    case "text":
      return true;
    case "category":
    case "heatmap":
    case "bar":
      return false;
    default:
      const _exhaustiveCheck: never = columnType;
      return _exhaustiveCheck;
  }
};

export const getColumnWidths = ({
  columns,
  chartWidth,
  tableWidth,
  limitColumnWidths,
}: {
  columns: ColumnWidthInput[];
  chartWidth: number;
  tableWidth: number;
  limitColumnWidths: boolean;
}) => {
  const baseWidths = columns.map((column) => {
    return getPercentWidth({ column, tableWidth }) ?? column.naturalWidth;
  });
  const totalWidth = baseWidths.reduce((sum, width) => sum + width, 0);
  const shouldLimit = limitColumnWidths && totalWidth > chartWidth;

  return columns.map((column, i) => {
    const width =
      shouldLimit && column.canBeWidthLimited && !column.widthPercent
        ? Math.min(column.naturalWidth, LIMITED_COLUMN_WIDTH)
        : baseWidths[i];

    return {
      width,
      isFixed: !!column.widthPercent && column.canBeWidthLimited,
      textOverflow: getTextOverflow({ column, width }),
    };
  });
};

const getPercentWidth = ({
  column,
  tableWidth,
}: {
  column: ColumnWidthInput;
  tableWidth: number;
}) => {
  if (!column.canBeWidthLimited || !column.widthPercent) {
    return;
  }

  return Math.max(
    MIN_PERCENT_COLUMN_WIDTH,
    Math.floor((tableWidth * column.widthPercent) / 100)
  );
};

const getTextOverflow = ({
  column,
  width,
}: {
  column: ColumnWidthInput;
  width: number;
}): TextOverflow => {
  if (width >= column.naturalWidth) {
    return "visible";
  }

  return column.wrapText ? "wrap" : "truncate";
};
