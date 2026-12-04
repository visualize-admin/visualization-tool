import { describe, expect, it } from "vitest";

import {
  getGridFocusProps,
  getNextPosition,
} from "@/charts/table/grid-navigation";

const navigate = ({
  key,
  row = 2,
  col = 1,
  ctrlKey = false,
  groupRows = [] as number[],
}: {
  key: string;
  row?: number;
  col?: number;
  ctrlKey?: boolean;
  groupRows?: number[];
}) => {
  return getNextPosition({
    key,
    ctrlKey,
    current: { row, col },
    rowCount: 10,
    colCount: 4,
    pageSize: 3,
    isGroupRow: (r) => groupRows.includes(r),
  });
};

describe("getNextPosition", () => {
  it("moves one cell with the arrow keys", () => {
    expect(navigate({ key: "ArrowUp" })).toEqual({ row: 1, col: 1 });
    expect(navigate({ key: "ArrowDown" })).toEqual({ row: 3, col: 1 });
    expect(navigate({ key: "ArrowLeft" })).toEqual({ row: 2, col: 0 });
    expect(navigate({ key: "ArrowRight" })).toEqual({ row: 2, col: 2 });
  });

  it("stops at the edges", () => {
    expect(navigate({ key: "ArrowUp", row: 0 })).toBeUndefined();
    expect(navigate({ key: "ArrowDown", row: 9 })).toBeUndefined();
    expect(navigate({ key: "ArrowLeft", col: 0 })).toBeUndefined();
    expect(navigate({ key: "ArrowRight", col: 3 })).toBeUndefined();
  });

  it("jumps to the row ends with Home and End, and the grid ends with Ctrl", () => {
    expect(navigate({ key: "Home" })).toEqual({ row: 2, col: 0 });
    expect(navigate({ key: "End" })).toEqual({ row: 2, col: 3 });
    expect(navigate({ key: "Home", ctrlKey: true })).toEqual({
      row: 0,
      col: 0,
    });
    expect(navigate({ key: "End", ctrlKey: true })).toEqual({
      row: 9,
      col: 3,
    });
  });

  it("moves a page of rows, stopping at the edges", () => {
    expect(navigate({ key: "PageDown" })).toEqual({ row: 5, col: 1 });
    expect(navigate({ key: "PageUp" })).toEqual({ row: 0, col: 1 });
    expect(navigate({ key: "PageDown", row: 8 })).toEqual({ row: 9, col: 1 });
  });

  it("keeps the column while passing group rows, which have one cell", () => {
    expect(navigate({ key: "ArrowDown", groupRows: [3] })).toEqual({
      row: 3,
      col: 1,
    });
    expect(
      navigate({ key: "ArrowRight", row: 3, groupRows: [3] })
    ).toBeUndefined();
    expect(navigate({ key: "Home", row: 3, groupRows: [3] })).toBeUndefined();
    expect(navigate({ key: "End", row: 3, groupRows: [3] })).toBeUndefined();
  });

  it("leaves Ctrl and Cmd shortcuts other than Home and End to the browser", () => {
    expect(navigate({ key: "ArrowRight", ctrlKey: true })).toBeUndefined();
    expect(navigate({ key: "PageDown", ctrlKey: true })).toBeUndefined();
  });

  it("ignores other keys", () => {
    expect(navigate({ key: "a" })).toBeUndefined();
  });
});

describe("getGridFocusProps", () => {
  const active = { row: 2, col: 1 };

  it("makes only the active cell a Tab stop", () => {
    expect(getGridFocusProps({ row: 2, col: 1, active }).tabIndex).toBe(0);
    expect(getGridFocusProps({ row: 2, col: 0, active }).tabIndex).toBe(-1);
    expect(getGridFocusProps({ row: 1, col: 1, active }).tabIndex).toBe(-1);
  });

  it("makes a group row's single cell the Tab stop for any column", () => {
    expect(
      getGridFocusProps({ row: 2, col: 0, active, isGroup: true })
    ).toEqual({
      tabIndex: 0,
      "data-grid-row": 2,
      "data-grid-col": 0,
      "data-grid-group": true,
    });
  });
});
