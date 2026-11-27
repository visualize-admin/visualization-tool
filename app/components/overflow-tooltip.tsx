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

  useEffect(() => {
    if (suppressed) {
      dismissed.current = false;
    }
  }, [suppressed]);

  const handleOpen = useEvent(() => {
    const element = overflowSelector
      ? ref.current?.querySelector(overflowSelector)
      : ref.current;

    if (
      !dismissed.current &&
      element &&
      element.scrollWidth > element.clientWidth
    ) {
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
