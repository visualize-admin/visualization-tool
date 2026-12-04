import { Tooltip, TooltipProps } from "@mui/material";
import {
  cloneElement,
  FocusEvent,
  MouseEvent,
  SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { useEvent } from "@/utils/use-event";

export const HIDE_NATIVE_TRUNCATION_TOOLTIP = {
  "&::after": { content: '""', display: "block" },
};

export const OverflowTooltip = ({
  children,
  overflowSelector,
  suppressed = false,
  ...props
}: Omit<TooltipProps, "open" | "onOpen" | "onClose" | "describeChild"> & {
  overflowSelector?: string;
  suppressed?: boolean;
}) => {
  const ref = useRef<HTMLElement>(null);
  const dismissed = useRef(false);
  const [open, setOpen] = useState(false);

  if (suppressed && open) {
    setOpen(false);
  }

  useEffect(trackLastInput, []);

  useEffect(() => {
    if (suppressed) {
      dismissed.current = false;
    }
  }, [suppressed]);

  const handleOpen = useEvent((event: SyntheticEvent) => {
    const isFromField =
      event.target instanceof Node && ref.current?.contains(event.target);

    if (!isFromField || (event.type === "focus" && lastInput !== "keyboard")) {
      return;
    }

    const element = overflowSelector
      ? ref.current?.querySelector(overflowSelector)
      : ref.current;

    if (!dismissed.current && element && isOverflowing(element)) {
      setOpen(true);
    }
  });
  const handleClose = (event?: Event | SyntheticEvent) => {
    dismissed.current = event?.type === "keydown";
    setOpen(false);
  };
  const handleMouseEnter = (event: MouseEvent) => {
    dismissed.current = false;
    children.props.onMouseEnter?.(event);
  };
  const handleBlur = (event: FocusEvent) => {
    dismissed.current = false;
    children.props.onBlur?.(event);
  };

  return (
    <Tooltip
      {...props}
      ref={ref}
      open={open}
      onOpen={handleOpen}
      onClose={handleClose}
      describeChild
    >
      {cloneElement(children, {
        title: children.props.title,
        "aria-describedby": children.props["aria-describedby"],
        onMouseEnter: handleMouseEnter,
        onBlur: handleBlur,
      })}
    </Tooltip>
  );
};

const isOverflowing = (element: Element) => {
  return (
    element.scrollWidth > element.clientWidth ||
    element.scrollHeight > element.clientHeight
  );
};

let lastInput: "keyboard" | "pointer" = "pointer";
let isTrackingInput = false;

const trackLastInput = () => {
  if (isTrackingInput) {
    return;
  }

  isTrackingInput = true;
  document.addEventListener(
    "keydown",
    () => {
      lastInput = "keyboard";
    },
    true
  );
  document.addEventListener(
    "pointerdown",
    () => {
      lastInput = "pointer";
    },
    true
  );
};
