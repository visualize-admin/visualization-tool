import { Box } from "@mui/material";
import { forwardRef } from "react";

import { TableContent, useTableContent } from "@/charts/table/table-content";

export const TableContentWrapper = forwardRef<HTMLDivElement, $FixMe>(
  ({ children, ...props }, ref) => {
    const { tableAriaProps, grid, header } = useTableContent();

    return (
      <Box
        ref={ref}
        {...props}
        role="grid"
        sx={{
          "&:focus-visible": { outline: "none" },
          "& [role=rowgroup] + [role=rowgroup] [data-grid-row]": {
            scrollMarginTop: `${header.height}px`,
          },
        }}
        {...tableAriaProps}
        {...grid.props}
        style={{
          ...props.style,
          height: props.style.height + header.height,
        }}
      >
        <TableContent>{children}</TableContent>
      </Box>
    );
  }
);
