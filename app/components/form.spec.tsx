import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Checkbox } from "@/components/form";

describe("Checkbox", () => {
  it("should generate unique ids for checkboxes sharing the same name", () => {
    const onChange = vi.fn();

    render(
      <>
        <Checkbox
          name="Element A"
          label="Element A"
          value="chart-1"
          checked
          onChange={onChange}
        />
        <Checkbox
          name="Element A"
          label="Element A"
          value="chart-2"
          checked
          onChange={onChange}
        />
      </>
    );

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes[0].id).not.toBe(checkboxes[1].id);

    // Clicking the second label should only toggle the second checkbox.
    fireEvent.click(screen.getAllByText("Element A")[1]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.value).toBe("chart-2");
  });
});
