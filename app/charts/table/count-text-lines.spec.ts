import { describe, expect, it } from "vitest";

import { countTextLines } from "@/charts/table/count-text-lines";

const measure = (text: string) => text.length * 10;

describe("countTextLines", () => {
  it("fits short text on one line", () => {
    expect(countTextLines({ text: "Zurich", width: 100, measure })).toBe(1);
  });

  it("wraps at word boundaries", () => {
    expect(
      countTextLines({ text: "aaaa bbbb cccc", width: 100, measure })
    ).toBe(2);
  });

  it("breaks words longer than the line", () => {
    expect(countTextLines({ text: "a".repeat(25), width: 100, measure })).toBe(
      3
    );
  });

  it("continues after a broken word on its last line", () => {
    expect(
      countTextLines({ text: `${"a".repeat(15)} bb`, width: 100, measure })
    ).toBe(2);
  });

  it("breaks long words between characters, like the browser", () => {
    const wide = (text: string) =>
      [...text].reduce((sum, char) => sum + (char === "w" ? 40 : 10), 0);

    expect(countTextLines({ text: "www", width: 100, measure: wide })).toBe(2);
  });

  it("keeps words joined by a non-breaking space together", () => {
    expect(countTextLines({ text: "a bb cc dd", width: 50, measure })).toBe(2);
    expect(
      countTextLines({ text: "a bb\u00a0cc dd", width: 50, measure })
    ).toBe(3);
  });

  it("breaks after a hyphen between words, like the browser", () => {
    expect(countTextLines({ text: "aaaaa-bbbbb", width: 80, measure })).toBe(2);
    expect(countTextLines({ text: "aaa-bbb", width: 100, measure })).toBe(1);
  });

  it("breaks after any hyphen followed by text, like the browser", () => {
    expect(countTextLines({ text: "aa 2020-2021", width: 80, measure })).toBe(
      2
    );
    expect(countTextLines({ text: "aa -negative", width: 40, measure })).toBe(
      3
    );
  });

  it("ignores repeated whitespace", () => {
    expect(countTextLines({ text: "  aa   bb  ", width: 100, measure })).toBe(
      1
    );
  });

  it("counts one line when there is no room", () => {
    expect(countTextLines({ text: "aaaa bbbb", width: 0, measure })).toBe(1);
  });
});
