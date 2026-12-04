import { t } from "@lingui/macro";

import { EncodingFieldType } from "@/charts/chart-config-ui-options";
import {
  columnCanBeWidthLimited,
  columnCanWrapText,
} from "@/charts/table/column-widths";
import { ColumnStyle } from "@/config-types";
import {
  ChartOptionCheckboxField,
  ChartOptionSelectField,
} from "@/configurator/components/field";
import { FIELD_VALUE_NONE } from "@/configurator/constants";

const WIDTH_PERCENTS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80];

export const TableColumnWidthOptions = ({
  field,
  columnStyleType,
}: {
  field: EncodingFieldType;
  columnStyleType: ColumnStyle["type"];
}) => {
  if (!columnCanBeWidthLimited(columnStyleType)) {
    return null;
  }

  return (
    <>
      <ChartOptionSelectField<number | string>
        id="widthPercent"
        label={t({
          id: "controls.table.column.width",
          message: "Column width",
        })}
        options={[
          {
            value: FIELD_VALUE_NONE,
            label: t({
              id: "controls.table.column.width.auto",
              message: "Auto",
            }),
            isNoneValue: true,
          },
          ...WIDTH_PERCENTS.map((percent) => ({
            value: `${percent}`,
            label: `${percent}%`,
          })),
        ]}
        getValue={(value) => {
          return value === FIELD_VALUE_NONE ? value : Number(value);
        }}
        getKey={(value) => `${value}`}
        field={field}
        path="widthPercent"
      />
      {columnCanWrapText(columnStyleType) ? (
        <ChartOptionCheckboxField
          label={t({
            id: "controls.table.column.wrap-text",
            message: "Wrap long text",
          })}
          field={field}
          path="wrapText"
        />
      ) : null}
    </>
  );
};
