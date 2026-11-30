import { describe, expect, it } from "vitest";

import {
  columnCanBeWidthLimited,
  columnCanWrapText,
  getColumnWidths,
} from "@/charts/table/column-widths";
import { LIMITED_COLUMN_WIDTH } from "@/charts/table/constants";

const TITLE = { naturalWidth: 600, canBeWidthLimited: true, wrapText: false };
const DATE = { naturalWidth: 100, canBeWidthLimited: true, wrapText: false };
const VOTES = { naturalWidth: 150, canBeWidthLimited: false, wrapText: false };

describe("getColumnWidths", () => {
  it("keeps natural widths and visible text by default", () => {
    expect(
      getColumnWidths({
        columns: [TITLE, DATE],
        chartWidth: 400,
        tableWidth: 400,
        limitColumnWidths: false,
      })
    ).toEqual([
      { width: 600, isFixed: false, textOverflow: "visible" },
      { width: 100, isFixed: false, textOverflow: "visible" },
    ]);
  });

  it("sizes a column to a percentage of the available width", () => {
    const [title, date] = getColumnWidths({
      columns: [{ ...TITLE, widthPercent: 40 }, DATE],
      chartWidth: 1000,
      tableWidth: 1000,
      limitColumnWidths: false,
    });

    expect(title).toEqual({
      width: 400,
      isFixed: true,
      textOverflow: "truncate",
    });
    expect(date).toEqual({
      width: 100,
      isFixed: false,
      textOverflow: "visible",
    });
  });

  it("rounds percentage widths down so they never add up to more than the table", () => {
    const widths = getColumnWidths({
      columns: [
        { ...TITLE, widthPercent: 50 },
        { ...TITLE, widthPercent: 50 },
      ],
      chartWidth: 793,
      tableWidth: 793,
      limitColumnWidths: false,
    });

    expect(widths.map(({ width }) => width)).toEqual([396, 396]);
  });

  it("widens a percentage column beyond its content", () => {
    const [date] = getColumnWidths({
      columns: [{ ...DATE, widthPercent: 30 }],
      chartWidth: 1000,
      tableWidth: 1000,
      limitColumnWidths: false,
    });

    expect(date).toEqual({
      width: 300,
      isFixed: true,
      textOverflow: "visible",
    });
  });

  it("keeps a minimum width for percentage columns on narrow tables", () => {
    const [title] = getColumnWidths({
      columns: [{ ...TITLE, widthPercent: 10 }],
      chartWidth: 400,
      tableWidth: 400,
      limitColumnWidths: false,
    });

    expect(title.width).toBe(80);
  });

  it("wraps instead of cutting off when the column wraps its text", () => {
    const [title] = getColumnWidths({
      columns: [{ ...TITLE, widthPercent: 40, wrapText: true }],
      chartWidth: 1000,
      tableWidth: 1000,
      limitColumnWidths: false,
    });

    expect(title.textOverflow).toBe("wrap");
  });

  it("ignores percentages on columns that can't be limited", () => {
    const [votes] = getColumnWidths({
      columns: [{ ...VOTES, widthPercent: 10 }],
      chartWidth: 1000,
      tableWidth: 1000,
      limitColumnWidths: false,
    });

    expect(votes).toEqual({
      width: 150,
      isFixed: false,
      textOverflow: "visible",
    });
  });

  it("caps automatic columns when the table overflows, but not percentage ones", () => {
    const [title, date, votes] = getColumnWidths({
      columns: [
        { ...TITLE, wrapText: true },
        { ...DATE, widthPercent: 50 },
        VOTES,
      ],
      chartWidth: 500,
      tableWidth: 500,
      limitColumnWidths: true,
    });

    expect(title).toEqual({
      width: LIMITED_COLUMN_WIDTH,
      isFixed: false,
      textOverflow: "wrap",
    });
    expect(date).toEqual({
      width: 250,
      isFixed: true,
      textOverflow: "visible",
    });
    expect(votes).toEqual({
      width: 150,
      isFixed: false,
      textOverflow: "visible",
    });
  });

  it("doesn't cap columns when the table fits", () => {
    const [title] = getColumnWidths({
      columns: [TITLE],
      chartWidth: 800,
      tableWidth: 800,
      limitColumnWidths: true,
    });

    expect(title).toEqual({
      width: 600,
      isFixed: false,
      textOverflow: "visible",
    });
  });
});

describe("columnCanBeWidthLimited", () => {
  it.each([
    ["text", true],
    ["category", true],
    ["heatmap", false],
    ["bar", false],
  ] as const)("returns %s → %s", (columnType, expected) => {
    expect(columnCanBeWidthLimited(columnType)).toBe(expected);
  });
});

describe("columnCanWrapText", () => {
  it.each([
    ["text", true],
    ["category", false],
    ["heatmap", false],
    ["bar", false],
  ] as const)("returns %s → %s", (columnType, expected) => {
    expect(columnCanWrapText(columnType)).toBe(expected);
  });
});
