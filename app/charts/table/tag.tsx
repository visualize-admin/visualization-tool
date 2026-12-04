import { Box } from "@mui/material";
import { hcl } from "d3-color";
import { forwardRef, HTMLAttributes, ReactNode } from "react";

import { HIDE_NATIVE_TRUNCATION_TOOLTIP } from "@/components/overflow-tooltip";

export const Tag = forwardRef<
  HTMLSpanElement,
  HTMLAttributes<HTMLSpanElement> & {
    tagColor: string;
    small?: boolean;
    noWrap?: boolean;
    children: ReactNode;
  }
>(({ tagColor, small = false, noWrap = false, children, ...props }, ref) => (
  <Box
    {...props}
    ref={ref}
    component="span"
    sx={{
      backgroundColor: tagColor,
      color: hcl(tagColor).l < 55 ? "#fff" : "#000",
      borderRadius: 8,
      px: 2,
      py: small ? "0.125rem" : 1,
      my: small ? 0 : 1,
      ...(noWrap && {
        minWidth: 0,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        ...HIDE_NATIVE_TRUNCATION_TOOLTIP,
      }),
    }}
  >
    {children}
  </Box>
));
