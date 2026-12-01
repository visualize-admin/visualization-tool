import { describe, expect, it } from "vitest";

import { FOCUS_OUTLINE_COLOR_VAR } from "@/federal-ci/components/common";
import { getFocusOutlineOnFill } from "@/themes/focus";

describe("getFocusOutlineOnFill", () => {
  it("keeps the default ring on light fills", () => {
    expect(getFocusOutlineOnFill({ fill: "#fff", fallback: "#000" })).toEqual(
      {}
    );
  });

  it("switches to the text color on fills close to the ring color", () => {
    expect(
      getFocusOutlineOnFill({ fill: "#8655F6", fallback: "#fff" })
    ).toEqual({ [FOCUS_OUTLINE_COLOR_VAR]: "rgb(255, 255, 255)" });
  });

  it("accepts named colors", () => {
    expect(
      getFocusOutlineOnFill({ fill: "rebeccapurple", fallback: "white" })
    ).toEqual({ [FOCUS_OUTLINE_COLOR_VAR]: "rgb(255, 255, 255)" });
    expect(getFocusOutlineOnFill({ fill: "gold", fallback: "black" })).toEqual(
      {}
    );
  });

  it("keeps the default ring when a color can't be read", () => {
    expect(
      getFocusOutlineOnFill({ fill: "grey.100", fallback: "grey.700" })
    ).toEqual({});
  });
});
