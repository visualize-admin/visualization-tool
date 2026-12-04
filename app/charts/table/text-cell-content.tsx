import { Box, Typography } from "@mui/material";

import { TextOverflow } from "@/charts/table/column-widths";
import { WRAPPED_LINE_HEIGHT } from "@/charts/table/wrapped-rows";
import {
  HIDE_NATIVE_TRUNCATION_TOOLTIP,
  OverflowTooltip,
} from "@/components/overflow-tooltip";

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
        <OverflowTooltip arrow title={text}>
          <Typography
            component="span"
            variant="inherit"
            noWrap
            sx={{
              ...OVERFLOWING_TEXT_SX,
              ...HIDE_NATIVE_TRUNCATION_TOOLTIP,
            }}
          >
            {text}
          </Typography>
        </OverflowTooltip>
      );
    case "wrap":
      return (
        <OverflowTooltip arrow title={text}>
          <Typography
            component="span"
            variant="inherit"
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
        </OverflowTooltip>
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
