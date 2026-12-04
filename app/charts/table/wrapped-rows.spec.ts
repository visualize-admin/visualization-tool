import { describe, expect, it } from "vitest";

import { getLineClamp } from "@/charts/table/wrapped-rows";

describe("getLineClamp", () => {
  it("clamps to the lines that fit in the row", () => {
    expect(getLineClamp(40)).toBe(1);
    expect(getLineClamp(58)).toBe(2);
    expect(getLineClamp(79)).toBe(3);
  });
});
