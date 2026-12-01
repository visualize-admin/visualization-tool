import {
  FocusEvent,
  KeyboardEvent,
  RefObject,
  useMemo,
  useRef,
  useState,
} from "react";
import { ListOnItemsRenderedProps, VariableSizeList } from "react-window";

import {
  scrollFocusedControlIntoView,
  setTabStop,
} from "@/charts/table/grid-focus";
import { handleGridKeyDown } from "@/charts/table/grid-keys";
import {
  CELL_SELECTOR,
  GridPosition,
  isSamePosition,
  readPosition,
} from "@/charts/table/grid-navigation";
import { useFocusParking } from "@/charts/table/use-focus-parking";
import { usePendingFocus } from "@/charts/table/use-pending-focus";
import { useEvent } from "@/utils/use-event";

export const useGridNavigation = ({
  rowCount,
  colCount,
  isGroupRow,
  grid,
  listRef,
}: {
  rowCount: number;
  colCount: number;
  isGroupRow: (row: number) => boolean;
  grid: HTMLElement | null;
  listRef: RefObject<VariableSizeList>;
}) => {
  const [position, setPosition] = useState<GridPosition>({ row: 0, col: 0 });
  const renderedRows = useRef({ start: 0, stop: 0, pageSize: 1 });
  const interactingCell = useRef<HTMLElement | null>(null);
  const active = useMemo(
    () => ({
      row: Math.min(position.row, rowCount - 1),
      col: Math.min(position.col, colCount - 1),
    }),
    [position, rowCount, colCount]
  );
  const parking = useFocusParking({
    grid,
    isGroupRow,
    active,
    renderedRows,
  });
  const focusPosition = usePendingFocus({
    grid,
    isGroupRow,
    listRef,
    onMove: setPosition,
  });

  const onKeyDown = useEvent((event: KeyboardEvent<HTMLElement>) => {
    if (parking.leaveFromParkedGrid({ event, active })) {
      return;
    }

    handleGridKeyDown({
      event,
      grid,
      active,
      rowCount,
      colCount,
      pageSize: renderedRows.current.pageSize,
      isGroupRow,
      focusPosition,
      interactingCell,
    });
  });

  const onFocus = useEvent((event: FocusEvent<HTMLElement>) => {
    const { isRestoring, isRefocus, shouldForward } = parking.trackFocus(event);

    if (!isRestoring && !isRefocus) {
      scrollFocusedControlIntoView(event);
    }

    if (event.target === event.currentTarget) {
      if (shouldForward) {
        focusPosition(active);
      }

      return;
    }

    const cell = event.target.closest<HTMLElement>(CELL_SELECTOR);

    if (cell) {
      if (interactingCell.current !== cell || event.target === cell) {
        interactingCell.current = null;
      }

      setPosition((previous) => {
        const focused = readPosition(cell, previous.col);

        return isSamePosition(previous, focused) ? previous : focused;
      });
      setTabStop({ grid, isActiveRendered: true });
    }
  });

  const onBlur = useEvent((event: FocusEvent<HTMLElement>) => {
    if (parking.trackBlur(event)) {
      interactingCell.current = null;
    }
  });

  const onItemsRendered = useEvent(
    ({
      overscanStartIndex,
      overscanStopIndex,
      visibleStartIndex,
      visibleStopIndex,
    }: ListOnItemsRenderedProps) => {
      renderedRows.current = {
        start: overscanStartIndex,
        stop: overscanStopIndex,
        pageSize: Math.max(1, visibleStopIndex - visibleStartIndex),
      };
      parking.syncWithRenderedRows();
    }
  );

  const gridProps = useMemo(
    () => ({ onKeyDown, onFocus, onBlur }),
    [onKeyDown, onFocus, onBlur]
  );

  return { active, gridProps, onItemsRendered };
};
