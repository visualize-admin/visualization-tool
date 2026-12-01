import {
  FocusEvent,
  KeyboardEvent,
  MutableRefObject,
  useEffect,
  useRef,
} from "react";

import {
  forgetIfFocusMovedAway,
  isCellInView,
  isFocusLost,
  setTabStop,
} from "@/charts/table/grid-focus";
import {
  findCell,
  GridPosition,
  isRowRendered,
} from "@/charts/table/grid-navigation";
import { useEvent } from "@/utils/use-event";

type RowRange = { start: number; stop: number };

export const useFocusParking = ({
  grid,
  isGroupRow,
  active,
  renderedRows,
}: {
  grid: HTMLElement | null;
  isGroupRow: (row: number) => boolean;
  active: GridPosition;
  renderedRows: MutableRefObject<RowRange>;
}) => {
  const lastFocused = useRef<HTMLElement | null>(null);
  const isParking = useRef(false);
  const isRestoring = useRef(false);
  const isParked = useRef(false);
  const latestActive = useRef(active);
  latestActive.current = active;

  useEffect(() => {
    setTabStop({
      grid,
      isActiveRendered: isRowRendered({
        row: active.row,
        rendered: renderedRows.current,
      }),
    });
  }, [grid, active.row, renderedRows]);

  const restoreIfVisible = useEvent(() => {
    const cell =
      grid && findCell({ grid, target: latestActive.current, isGroupRow });

    if (
      isParked.current &&
      document.activeElement === grid &&
      cell &&
      isCellInView({ grid, cell })
    ) {
      focusQuietly(latestActive.current);
    }
  });

  useEffect(() => {
    grid?.addEventListener("scroll", restoreIfVisible, { passive: true });

    return () => grid?.removeEventListener("scroll", restoreIfVisible);
  }, [grid, restoreIfVisible]);

  const trackFocus = (event: FocusEvent<HTMLElement>) => {
    const { target, currentTarget, relatedTarget } = event;
    const isRestoringFocus = isRestoring.current;
    const isRefocus = lastFocused.current === target && !relatedTarget;
    const shouldForward =
      target === currentTarget &&
      !isParking.current &&
      lastFocused.current !== target &&
      !currentTarget.contains(relatedTarget) &&
      currentTarget.matches(":focus-visible");
    isParking.current = false;
    isRestoring.current = false;
    lastFocused.current = target;

    if (target !== grid) {
      isParked.current = false;
    }

    return { isRestoring: isRestoringFocus, isRefocus, shouldForward };
  };

  const trackBlur = (event: FocusEvent<HTMLElement>) => {
    if (
      !document.hasFocus() ||
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return false;
    }

    isParked.current = false;
    forgetIfFocusMovedAway({ lastFocused, blurred: event.target });

    return true;
  };

  const focusQuietly = (active: GridPosition) => {
    const cell = grid && findCell({ grid, target: active, isGroupRow });

    if (cell) {
      isRestoring.current = true;
      cell.focus({ preventScroll: true });
    }
  };

  const leaveFromParkedGrid = ({
    event,
    active,
  }: {
    event: KeyboardEvent<HTMLElement>;
    active: GridPosition;
  }) => {
    if (event.target !== grid || event.key !== "Tab" || event.shiftKey) {
      return false;
    }

    focusQuietly(active);

    return true;
  };

  const syncWithRenderedRows = () => {
    if (!grid) {
      return;
    }

    setTabStop({
      grid,
      isActiveRendered: isRowRendered({
        row: latestActive.current.row,
        rendered: renderedRows.current,
      }),
    });
    restoreIfVisible();

    if (isFocusLost(lastFocused.current)) {
      isParking.current = true;
      isParked.current = true;
      grid.focus({ preventScroll: true });
    }
  };

  return { trackFocus, trackBlur, syncWithRenderedRows, leaveFromParkedGrid };
};
