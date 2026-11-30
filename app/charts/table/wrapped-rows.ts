import { useCallback, useMemo } from "react";
import { ColumnInstance, Row } from "react-table";

import { useChartState } from "@/charts/shared/chart-state";
import { countTextLines } from "@/charts/table/count-text-lines";
import { isLinkedColumn } from "@/charts/table/linked-cell-wrapper";
import { TableChartState } from "@/charts/table/table-state";
import { Observation } from "@/domain/data";
import { useLocale } from "@/locales/use-locale";
import { getTextWidth } from "@/utils/get-text-width";

export const WRAPPED_LINE_HEIGHT = 21;

const WRAPPED_ROW_PADDING = 16;
const MAX_WRAPPED_LINES = 3;
const FONT_SIZE = 14;
const CELL_PADDING = 24;
const LINK_ICON_ROOM = 20;

type WrappedColumn = {
  id: string;
  textWidth: number;
  format: (value: Observation[string]) => string;
  measure: (text: string) => number;
};

export const useRowHeights = ({
  rows,
  visibleColumns,
  totalColumnsWidth,
  tableWidth,
}: {
  rows: Row<Observation>[];
  visibleColumns: ColumnInstance<Observation>[];
  totalColumnsWidth: number;
  tableWidth: number;
}) => {
  const { rowHeight, tableColumnsMeta, textOverflows, links } =
    useChartState() as TableChartState;
  const locale = useLocale();

  const wrappedColumns = useMemo(() => {
    const spareWidth = Math.max(0, tableWidth - totalColumnsWidth);
    const growingWidth = visibleColumns.reduce((sum, column) => {
      return column.canResize ? sum + column.totalWidth : sum;
    }, 0);
    const getRenderedWidth = (column: ColumnInstance<Observation>) => {
      return column.canResize && growingWidth > 0
        ? column.totalWidth + (spareWidth * column.totalWidth) / growingWidth
        : column.totalWidth;
    };

    return visibleColumns.flatMap((column): WrappedColumn[] => {
      if (textOverflows[column.id] !== "wrap") {
        return [];
      }

      const meta = tableColumnsMeta[column.id];
      const linkRoom = isLinkedColumn({
        links,
        locale,
        slugifiedId: column.id,
      })
        ? LINK_ICON_ROOM
        : 0;

      return [
        {
          id: column.id,
          textWidth: getRenderedWidth(column) - CELL_PADDING - linkRoom,
          format: (value) => meta.formatter({ value }),
          measure: makeCachedMeasure(meta.textStyle === "bold" ? 700 : 400),
        },
      ];
    });
  }, [
    visibleColumns,
    totalColumnsWidth,
    tableWidth,
    textOverflows,
    tableColumnsMeta,
    links,
    locale,
  ]);

  return useCallback(
    (index: number) => {
      const row = rows[index];

      if (wrappedColumns.length === 0 || row.subRows.length > 0) {
        return rowHeight;
      }

      const lines = wrappedColumns.reduce((max, column) => {
        return Math.max(
          max,
          countTextLines({
            text: column.format(row.values[column.id]),
            width: column.textWidth,
            measure: column.measure,
          })
        );
      }, 1);

      return Math.max(
        rowHeight,
        Math.min(lines, MAX_WRAPPED_LINES) * WRAPPED_LINE_HEIGHT +
          WRAPPED_ROW_PADDING
      );
    },
    [rows, wrappedColumns, rowHeight]
  );
};

export const getLineClamp = (rowHeight: number) => {
  return Math.max(
    1,
    Math.floor((rowHeight - WRAPPED_ROW_PADDING) / WRAPPED_LINE_HEIGHT)
  );
};

const makeCachedMeasure = (fontWeight: number) => {
  const widths = new Map<string, number>();

  return (text: string) => {
    let width = widths.get(text);

    if (width === undefined) {
      width = getTextWidth(text, { fontSize: FONT_SIZE, fontWeight });
      widths.set(text, width);
    }

    return width;
  };
};
