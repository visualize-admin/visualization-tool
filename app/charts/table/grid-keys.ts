import { KeyboardEvent, MutableRefObject } from "react";

import {
  CELL_SELECTOR,
  getNextPosition,
  GridPosition,
  isSamePosition,
  readPosition,
  WIDGET_SELECTOR,
} from "@/charts/table/grid-navigation";

const NAVIGATION_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

export const handleGridKeyDown = ({
  event,
  grid,
  active,
  rowCount,
  colCount,
  pageSize,
  isGroupRow,
  focusPosition,
  interactingCell,
}: {
  event: KeyboardEvent<HTMLElement>;
  grid: HTMLElement | null;
  active: GridPosition;
  rowCount: number;
  colCount: number;
  pageSize: number;
  isGroupRow: (row: number) => boolean;
  focusPosition: (position: GridPosition) => void;
  interactingCell: MutableRefObject<HTMLElement | null>;
}) => {
  const target = event.target as HTMLElement;
  const cell =
    target === grid ? null : target.closest<HTMLElement>(CELL_SELECTOR);

  if (event.altKey || !grid || (target !== grid && !grid.contains(cell))) {
    return;
  }

  if (event.key === " " && !target.matches("button")) {
    event.preventDefault();
    return;
  }

  if (cell) {
    if (target !== cell && interactingCell.current === cell) {
      handleWidgetKey({ event, cell, target, interactingCell });

      if (NAVIGATION_KEYS.has(event.key) && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
      }

      return;
    }

    if (target !== cell && event.key === "Tab" && event.shiftKey) {
      grid.focus({ preventScroll: true });
      return;
    }

    if (handleCellKey({ event, cell, target, interactingCell })) {
      return;
    }
  }

  const ctrlKey = event.ctrlKey || event.metaKey;
  const current = cell ? readPosition(cell, active.col) : active;
  const next = getNextPosition({
    key: event.key,
    ctrlKey,
    current,
    rowCount,
    colCount,
    pageSize,
    isGroupRow,
  });

  if (next && isSamePosition(next, current)) {
    event.preventDefault();
  } else if (next) {
    event.preventDefault();
    focusPosition(next);
  } else if (!ctrlKey && NAVIGATION_KEYS.has(event.key)) {
    event.preventDefault();
  }
};

const handleCellKey = ({
  event,
  cell,
  target,
  interactingCell,
}: {
  event: KeyboardEvent<HTMLElement>;
  cell: HTMLElement;
  target: HTMLElement;
  interactingCell: MutableRefObject<HTMLElement | null>;
}) => {
  if (
    (event.key === "Enter" || event.key === "F2") &&
    !target.matches(WIDGET_SELECTOR)
  ) {
    const widget = cell.querySelector<HTMLElement>(WIDGET_SELECTOR);

    if (widget) {
      event.preventDefault();
      interactingCell.current = cell;
      widget.focus();
    }

    return true;
  }

  return false;
};

const handleWidgetKey = ({
  event,
  cell,
  target,
  interactingCell,
}: {
  event: KeyboardEvent<HTMLElement>;
  cell: HTMLElement;
  target: HTMLElement;
  interactingCell: MutableRefObject<HTMLElement | null>;
}) => {
  if (event.key === "Escape") {
    event.preventDefault();
    interactingCell.current = null;
    cell.focus();
  } else if (event.key === "Tab" && interactingCell.current === cell) {
    const widgets = [...cell.querySelectorAll<HTMLElement>(WIDGET_SELECTOR)];
    const index = widgets.indexOf(target);
    const step = event.shiftKey ? -1 : 1;
    event.preventDefault();
    widgets[(index + step + widgets.length) % widgets.length]?.focus();
  }
};
