export type GridPosition = { row: number; col: number };

export type GridFocusProps = {
  tabIndex: number;
  "data-grid-row": number;
  "data-grid-col": number;
  "data-grid-group"?: boolean;
};

export const CELL_SELECTOR = "[data-grid-row]";
export const WIDGET_SELECTOR = "a[href], button";

export const getGridFocusProps = ({
  row,
  col,
  active,
  isGroup = false,
}: {
  row: number;
  col: number;
  active: GridPosition;
  isGroup?: boolean;
}): GridFocusProps => {
  return {
    tabIndex: row === active.row && (isGroup || col === active.col) ? 0 : -1,
    "data-grid-row": row,
    "data-grid-col": col,
    ...(isGroup && { "data-grid-group": true }),
  };
};

export const getNextPosition = ({
  key,
  ctrlKey,
  current,
  rowCount,
  colCount,
  pageSize,
  isGroupRow,
}: {
  key: string;
  ctrlKey: boolean;
  current: GridPosition;
  rowCount: number;
  colCount: number;
  pageSize: number;
  isGroupRow: (row: number) => boolean;
}): GridPosition | undefined => {
  const lastRow = rowCount - 1;
  const lastCol = colCount - 1;
  const { row, col } = current;
  const inGroupRow = isGroupRow(row);

  if (ctrlKey && key !== "Home" && key !== "End") {
    return;
  }

  switch (key) {
    case "ArrowUp":
      return row > 0 ? { row: row - 1, col } : undefined;
    case "ArrowDown":
      return row < lastRow ? { row: row + 1, col } : undefined;
    case "ArrowLeft":
      return !inGroupRow && col > 0 ? { row, col: col - 1 } : undefined;
    case "ArrowRight":
      return !inGroupRow && col < lastCol ? { row, col: col + 1 } : undefined;
    case "Home":
      if (ctrlKey) {
        return { row: 0, col: 0 };
      }

      return inGroupRow ? undefined : { row, col: 0 };
    case "End":
      if (ctrlKey) {
        return { row: lastRow, col: lastCol };
      }

      return inGroupRow ? undefined : { row, col: lastCol };
    case "PageUp":
      return { row: Math.max(0, row - pageSize), col };
    case "PageDown":
      return { row: Math.min(lastRow, row + pageSize), col };
    default:
      return;
  }
};

export const readPosition = (cell: HTMLElement, desiredCol: number) => {
  const row = Number(cell.dataset.gridRow);
  const col = Number(cell.dataset.gridCol);

  return { row, col: cell.dataset.gridGroup ? desiredCol : col };
};

export const isSamePosition = (a: GridPosition, b: GridPosition) => {
  return a.row === b.row && a.col === b.col;
};

export const findCell = ({
  grid,
  target,
  isGroupRow,
}: {
  grid: HTMLElement | null;
  target: GridPosition;
  isGroupRow: (row: number) => boolean;
}) => {
  const col = isGroupRow(target.row) ? 0 : target.col;

  return grid?.querySelector<HTMLElement>(
    `[data-grid-row="${target.row}"][data-grid-col="${col}"]`
  );
};

export const isRowRendered = ({
  row,
  rendered,
}: {
  row: number;
  rendered: { start: number; stop: number };
}) => {
  return row === 0 || (row - 1 >= rendered.start && row - 1 <= rendered.stop);
};
