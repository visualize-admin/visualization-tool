import { RefObject, useEffect, useRef } from "react";
import { VariableSizeList } from "react-window";

import { findCell, GridPosition } from "@/charts/table/grid-navigation";
import { useEvent } from "@/utils/use-event";

export const usePendingFocus = ({
  grid,
  isGroupRow,
  listRef,
  onMove,
}: {
  grid: HTMLElement | null;
  isGroupRow: (row: number) => boolean;
  listRef: RefObject<VariableSizeList>;
  onMove: (position: GridPosition) => void;
}) => {
  const pendingFocus = useRef<GridPosition>();

  useEffect(() => {
    const target = pendingFocus.current;

    if (!target) {
      return;
    }

    if (!isFocusInside(grid)) {
      pendingFocus.current = undefined;
      return;
    }

    const element = findCell({ grid, target, isGroupRow });

    if (element) {
      pendingFocus.current = undefined;
      element.focus();
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });

  return useEvent((target: GridPosition) => {
    onMove(target);
    pendingFocus.current = target;

    if (target.row > 0) {
      listRef.current?.scrollToItem(target.row - 1);
    }

    findCell({ grid, target, isGroupRow })?.focus();
  });
};

const isFocusInside = (grid: HTMLElement | null) => {
  const focused = document.activeElement;

  return focused === document.body || !!grid?.contains(focused);
};
