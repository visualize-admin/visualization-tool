import { Box } from "@mui/material";
import { Row } from "react-table";
import { ListChildComponentProps } from "react-window";

import { CellDesktop } from "@/charts/table/cell-desktop";
import {
  getGridFocusProps,
  GridPosition,
} from "@/charts/table/grid-navigation";
import { GroupHeader } from "@/charts/table/group-header";
import { TableChartState } from "@/charts/table/table-state";
import { getLineClamp } from "@/charts/table/wrapped-rows";
import { Observation } from "@/domain/data";

export type DesktopRowData = {
  rows: Row<Observation>[];
  prepareRow: (row: Row<Observation>) => void;
  tableColumnsMeta: TableChartState["tableColumnsMeta"];
  rowHeaderColumnId: string | undefined;
  groupingLevels: number;
  columnCount: number;
  className: string;
  active: GridPosition;
};

/** Defined once, so react-window keeps rows mounted (and focus inside them) when the data changes. Same for `MobileRow`. */
export const DesktopRow = ({
  index,
  style,
  data,
}: ListChildComponentProps<DesktopRowData>) => {
  const row = data.rows[index];
  data.prepareRow(row);

  return (
    <Box
      {...row.getRowProps({
        style: { ...style, minWidth: "100%" },
      })}
      aria-rowindex={index + 2}
      className={data.className}
    >
      {row.subRows.length === 0 ? (
        row.cells.map((cell, i) => {
          return (
            <CellDesktop
              key={i}
              cell={cell}
              columnMeta={data.tableColumnsMeta[cell.column.id]}
              isRowHeader={cell.column.id === data.rowHeaderColumnId}
              lineClamp={getLineClamp(Number(style.height))}
              focusProps={getGridFocusProps({
                row: index + 1,
                col: i,
                active: data.active,
              })}
            />
          );
        })
      ) : (
        <GroupHeader
          row={row}
          groupingLevels={data.groupingLevels}
          colSpan={data.columnCount}
          focusProps={getGridFocusProps({
            row: index + 1,
            col: 0,
            active: data.active,
            isGroup: true,
          })}
        />
      )}
    </Box>
  );
};
