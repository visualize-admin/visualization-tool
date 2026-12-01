import { FocusEvent, MutableRefObject } from "react";

export const isFocusLost = (lastFocused: HTMLElement | null) => {
  return (
    !!lastFocused &&
    !lastFocused.isConnected &&
    document.activeElement === document.body
  );
};

export const forgetIfFocusMovedAway = ({
  lastFocused,
  blurred,
}: {
  lastFocused: MutableRefObject<HTMLElement | null>;
  blurred: HTMLElement;
}) => {
  requestAnimationFrame(() => {
    if (lastFocused.current === blurred && blurred.isConnected) {
      lastFocused.current = null;
    }
  });
};

// Browsers don't scroll partly visible elements on focus, which leaves their focus ring clipped.
export const scrollFocusedControlIntoView = (e: FocusEvent<HTMLElement>) => {
  if (e.target !== e.currentTarget && e.target.matches(":focus-visible")) {
    e.target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
};

export const setTabStop = ({
  grid,
  isActiveRendered,
}: {
  grid: HTMLElement | null;
  isActiveRendered: boolean;
}) => {
  if (grid) {
    grid.tabIndex = isActiveRendered ? -1 : 0;
  }
};

export const isCellInView = ({
  grid,
  cell,
}: {
  grid: HTMLElement;
  cell: HTMLElement;
}) => {
  const gridBox = grid.getBoundingClientRect();
  const header = grid.querySelector("[role=rowgroup]");
  const top = header?.getBoundingClientRect().bottom ?? gridBox.top;
  const left = gridBox.left + grid.clientLeft;
  const cellBox = cell.getBoundingClientRect();

  return (
    cellBox.bottom > top &&
    cellBox.top < gridBox.top + grid.clientTop + grid.clientHeight &&
    cellBox.right > left &&
    cellBox.left < left + grid.clientWidth
  );
};
