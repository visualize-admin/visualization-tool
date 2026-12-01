import { Box, Typography } from "@mui/material";

import { TextOverflow } from "@/charts/table/column-widths";
import { WRAPPED_LINE_HEIGHT } from "@/charts/table/wrapped-rows";
import { HIDE_NATIVE_TRUNCATION_TOOLTIP } from "@/components/overflow-tooltip";

export const TextCellContent = ({
  text,
  textOverflow,
  lineClamp,
}: {
  text: string;
  textOverflow: TextOverflow;
  lineClamp: number;
}) => {
  switch (textOverflow) {
    case "visible":
      return (
        <Box component="span" sx={{ lineHeight: 1.5 }}>
          {text}
        </Box>
      );
    case "truncate":
      return (
        <Typography
          component="span"
          variant="inherit"
          noWrap
          data-cell-text
          sx={{
            ...OVERFLOWING_TEXT_SX,
            ...HIDE_NATIVE_TRUNCATION_TOOLTIP,
          }}
        >
          {text}
        </Typography>
      );
    case "wrap":
      return (
        <Typography
          component="span"
          variant="inherit"
          data-cell-text
          sx={{
            ...OVERFLOWING_TEXT_SX,
            display: "-webkit-box",
            overflow: "hidden",
            overflowWrap: "anywhere",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: lineClamp,
          }}
        >
          {text}
        </Typography>
      );
    default:
      const _exhaustiveCheck: never = textOverflow;
      return _exhaustiveCheck;
  }
};

const OVERFLOWING_TEXT_SX = {
  fontWeight: "inherit",
  lineHeight: `${WRAPPED_LINE_HEIGHT}px`,
};
