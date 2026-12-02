import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Input, Radio, RadioGroup, Select } from "@/components/form";

vi.mock("@lingui/macro", () => ({
  Trans: ({ children }: { children: ReactNode }) => children,
  t: ({ message }: { message: string }) => message,
  defineMessage: ({ message }: { message: string }) => message,
}));

vi.mock("@/locales/use-locale", () => ({
  useLocale: () => "en",
}));

afterEach(cleanup);

const LONG_TEXT = "Eidg. Volksinitiative (Ausgearbeiteter Entwurf)";

describe("RadioGroup", () => {
  it("exposes a labelled radio group", () => {
    render(
      <RadioGroup label="Scale type">
        <Radio label="Linear" name="scale" value="linear" checked />
        <Radio label="Log" name="scale" value="log" />
      </RadioGroup>
    );

    const group = screen.getByRole("radiogroup", { name: "Scale type" });
    expect(group.querySelectorAll("input[type=radio]")).toHaveLength(2);
  });
});

describe("RadioGroup with a visible caption", () => {
  it("is labelled by the caption and shares one name", () => {
    render(
      <>
        <p id="type-label">Palette type</p>
        <RadioGroup labelId="type-label">
          <Radio label="Categorical" name="type" value="categorical" checked />
          <Radio label="Diverging" name="type" value="diverging" />
        </RadioGroup>
      </>
    );

    const group = screen.getByRole("radiogroup", { name: "Palette type" });
    const names = [...group.querySelectorAll("input")].map((i) => i.name);
    expect(new Set(names)).toEqual(new Set(["type"]));
  });
});

describe("Input", () => {
  it("links the error message to the invalid input", () => {
    render(
      <Input name="title" label="Title" error errorMessage="Name taken" />
    );
    const input = screen.getByRole("textbox", { name: "Title" });

    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("title-error");
    expect(document.getElementById("title-error")?.textContent).toBe(
      "Name taken"
    );
  });

  it("keeps an empty live region while there is no error", () => {
    render(<Input name="title" label="Title" />);
    const input = screen.getByRole("textbox", { name: "Title" });

    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBeNull();
    expect(
      document.getElementById("title-error")?.getAttribute("aria-live")
    ).toBe("polite");
  });
});

describe("Select", () => {
  it("names the combobox by its label", () => {
    render(
      <Select
        id="sort"
        label="Sort by"
        value="name"
        options={[
          { value: "name", label: "Name" },
          { value: "date", label: "Date" },
        ]}
      />
    );

    expect(screen.getByRole("combobox", { name: /^Sort by/ })).toBeTruthy();
  });

  it("keeps the names of buttons inside its label", () => {
    render(
      <Select
        id="filter"
        label={
          <>
            Region <button>Info</button>
          </>
        }
        value="zh"
        options={[{ value: "zh", label: "Zurich" }]}
      />
    );

    expect(screen.getByRole("button", { name: "Info" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: /^Region Info/ })).toBeTruthy();
  });
});

describe("Select with a cut-off value", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows a cut-off value in a tooltip and hides it when the menu opens", () => {
    render(
      <Select
        id="form"
        label="Form"
        value="draft"
        options={[
          { value: "draft", label: LONG_TEXT },
          { value: "proposal", label: "General proposal" },
        ]}
        onChange={() => {}}
      />
    );
    const field = screen.getByRole("combobox");
    Object.defineProperties(field, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 200 },
    });
    act(() => {
      fireEvent.keyDown(document.body, { key: "Tab" });
      field.focus();
      vi.runAllTimers();
    });

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);

    act(() => {
      fireEvent.keyDown(field, { key: "ArrowDown" });
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });

  it("shows a cut-off value on keyboard focus, but not when a click closes the menu", () => {
    render(
      <>
        <button>Before</button>
        <Select
          id="form"
          label="Form"
          value="draft"
          options={[
            { value: "draft", label: LONG_TEXT },
            { value: "proposal", label: "General proposal" },
          ]}
          onChange={() => {}}
        />
      </>
    );
    const field = screen.getByRole("combobox");
    Object.defineProperties(field, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 200 },
    });
    act(() => {
      fireEvent.keyDown(document.body, { key: "Tab" });
      field.focus();
      fireEvent.keyDown(field, { key: "ArrowDown" });
      vi.advanceTimersByTime(1000);
    });
    act(() => {
      const backdrop = document.querySelector(".MuiBackdrop-root")!;
      fireEvent.pointerDown(backdrop);
      fireEvent.click(backdrop);
      vi.advanceTimersByTime(1000);
    });

    expect(document.activeElement).toBe(field);
    expect(screen.queryByRole("tooltip")).toBeNull();

    act(() => {
      screen.getByRole("button", { name: "Before" }).focus();
      fireEvent.keyDown(document.body, { key: "Tab" });
      field.focus();
      vi.runAllTimers();
    });

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("leaves the tooltip to the hint when the field has one", () => {
    render(
      <Select
        id="form"
        label="Form"
        value="draft"
        hint="Only one measure can be shown"
        options={[{ value: "draft", label: LONG_TEXT }]}
        onChange={() => {}}
      />
    );
    const field = screen.getByRole("combobox");
    Object.defineProperties(field, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 200 },
    });
    act(() => {
      fireEvent.keyDown(document.body, { key: "Tab" });
      field.focus();
      vi.runAllTimers();
    });

    expect(
      screen
        .queryAllByRole("tooltip")
        .some((tooltip) => tooltip.textContent === LONG_TEXT)
    ).toBe(false);
  });
});
