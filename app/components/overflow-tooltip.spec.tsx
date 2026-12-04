import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createPortal } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OverflowTooltip } from "@/components/overflow-tooltip";

const LONG_TEXT = "Eidg. Volksinitiative (Ausgearbeiteter Entwurf)";
const CUT = { scrollWidth: 300, clientWidth: 200 };
const FITS = { scrollWidth: 200, clientWidth: 200 };
const CLAMPED = { ...FITS, scrollHeight: 84, clientHeight: 63 };

type Size = {
  scrollWidth: number;
  clientWidth: number;
  scrollHeight?: number;
  clientHeight?: number;
};

describe("OverflowTooltip", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows the full text on keyboard focus when it is cut", () => {
    renderField({ size: CUT });
    focusWithKeyboard();

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("shows the full text when wrapped text is clamped", () => {
    renderField({ size: CLAMPED });
    focusWithKeyboard();

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("shows nothing, not even a native title, when the text fits", () => {
    renderField({ size: FITS });

    expect(getWrapper().getAttribute("title")).toBeNull();

    focusWithKeyboard();
    hover();

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("closes on Escape", () => {
    renderField({ size: CUT });
    focusWithKeyboard();
    pressEscape();

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("stays closed after Escape until the pointer comes back", () => {
    renderField({ size: CUT });
    focusWithKeyboard();
    pressEscape();
    hover();

    expect(screen.queryByRole("tooltip")).toBeNull();

    hover({ from: document.body });

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("stays closed after Escape until focus moves away", () => {
    renderField({ size: CUT });
    focusWithKeyboard();
    pressEscape();
    focusWithKeyboard();

    expect(screen.queryByRole("tooltip")).toBeNull();

    act(() => {
      getField().blur();
      vi.runAllTimers();
    });
    focusWithKeyboard();

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("calls the field's own pointer and focus handlers", () => {
    const onMouseEnter = vi.fn();
    const onBlur = vi.fn();
    renderField({ size: CUT, onMouseEnter, onBlur });
    focusWithKeyboard();
    act(() => {
      fireEvent.mouseEnter(getWrapper());
      getField().blur();
    });

    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("closes and stays closed while suppressed", () => {
    const { rerender } = renderField({ size: CUT });
    focusWithKeyboard();
    rerender(<Field suppressed />);
    hover();

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("forgets an Escape dismissal once the field's menu was open", () => {
    const { rerender } = renderField({ size: CUT });
    focusWithKeyboard();
    pressEscape();
    rerender(<Field suppressed />);
    rerender(<Field />);
    hover();

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("shows on hover when the pointer is still on the field as its menu closes", () => {
    const { rerender } = renderField({ size: CUT });
    rerender(<Field suppressed />);
    rerender(<Field />);
    hover();

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("stays closed when focus comes back after a pointer press, as when a menu closes on a click", () => {
    renderField({ size: CUT });
    focusAfterPointerPress();

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("shows on keyboard focus after a pointer press focused it before", () => {
    renderField({ size: CUT });
    focusAfterPointerPress();
    act(() => {
      getField().blur();
    });
    focusWithKeyboard();

    expect(screen.getByRole("tooltip").textContent).toBe(LONG_TEXT);
  });

  it("stays closed when the pointer moves over the field's closing menu", () => {
    const { rerender } = renderField({ size: CUT });
    rerender(<Field withMenu />);
    act(() => {
      fireEvent.mouseOver(screen.getByRole("menu"), {
        relatedTarget: document.body,
      });
      vi.runAllTimers();
    });

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("keeps the field's own name and adds no description", () => {
    renderField({ size: CUT });
    focusWithKeyboard();

    expect(screen.getByRole("button", { name: "Form" })).toBeTruthy();
    expect(getWrapper().getAttribute("aria-describedby")).toBeNull();
  });
});

const Field = ({
  suppressed,
  withMenu,
  onMouseEnter,
  onBlur,
}: {
  suppressed?: boolean;
  withMenu?: boolean;
  onMouseEnter?: () => void;
  onBlur?: () => void;
}) => {
  return (
    <OverflowTooltip
      title={LONG_TEXT}
      overflowSelector="button"
      suppressed={suppressed}
    >
      <div onMouseEnter={onMouseEnter} onBlur={onBlur}>
        <button aria-label="Form">{LONG_TEXT}</button>
        {withMenu && createPortal(<div role="menu" />, document.body)}
      </div>
    </OverflowTooltip>
  );
};

const renderField = ({
  size,
  onMouseEnter,
  onBlur,
}: {
  size: Size;
  onMouseEnter?: () => void;
  onBlur?: () => void;
}) => {
  const result = render(<Field onMouseEnter={onMouseEnter} onBlur={onBlur} />);
  Object.defineProperties(getField(), {
    scrollWidth: { value: size.scrollWidth },
    clientWidth: { value: size.clientWidth },
    scrollHeight: { value: size.scrollHeight ?? 0 },
    clientHeight: { value: size.clientHeight ?? 0 },
  });

  return result;
};

const getField = () => screen.getByRole("button", { name: "Form" });

const getWrapper = () => getField().parentElement!;

const focusWithKeyboard = () => {
  act(() => {
    fireEvent.keyDown(document.body, { key: "Tab" });
    getField().focus();
    vi.runAllTimers();
  });
};

const focusAfterPointerPress = () => {
  act(() => {
    fireEvent.pointerDown(document.body);
    getField().focus();
    vi.runAllTimers();
  });
};

const hover = ({ from = getWrapper() }: { from?: Element } = {}) => {
  act(() => {
    fireEvent.mouseOver(getField(), { relatedTarget: from });
    vi.runAllTimers();
  });
};

const pressEscape = () => {
  act(() => {
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  });
  act(() => {
    vi.runAllTimers();
  });
};
