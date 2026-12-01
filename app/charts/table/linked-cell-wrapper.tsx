import { sanitizeUrl } from "@braintree/sanitize-url";
import { Link, Theme } from "@mui/material";
import { makeStyles } from "@mui/styles";
import { ReactNode } from "react";
import { Cell } from "react-table";

import { getSlugifiedId } from "@/charts/shared/chart-helpers";
import { GridFocusProps } from "@/charts/table/grid-navigation";
import { ColumnMeta } from "@/charts/table/table-state";
import { TableLinks } from "@/config-types";
import { getObservationIriKey, Observation } from "@/domain/data";
import { Icon } from "@/icons";
import { useLocale } from "@/locales/use-locale";

const useStyles = makeStyles((theme: Theme) => ({
  link: {
    overflow: "hidden",
    display: "inline-flex",
    alignItems: "center",
    gap: theme.spacing(1),
    minWidth: 0,
    color: "inherit",
    fontWeight: "inherit",
    textDecoration: "none",

    "&:hover": {
      textDecoration: "underline",
    },
  },
}));

const getLinkHref = (
  cell: Cell<Observation>,
  baseUrl: string,
  componentId: string
): string => {
  const slugifiedId = getSlugifiedId(componentId);
  const { original } = cell.row;
  const iriValue = original[getSlugifiedId(getObservationIriKey(componentId))];
  const rawValue = original[slugifiedId];
  const value = iriValue
    ? `${iriValue}`.split("/").pop() || iriValue
    : rawValue;

  return sanitizeUrl(`${baseUrl}${value}`);
};

export const LinkedCellWrapper = ({
  children,
  href,
  focusProps,
}: {
  children: ReactNode;
  href?: string;
  focusProps?: GridFocusProps;
}) => {
  const classes = useStyles();

  if (!href) {
    return <>{children}</>;
  }

  return (
    <Link
      {...focusProps}
      className={classes.link}
      href={href}
      target="_parent"
      title={href}
      style={{ flex: 1, justifyContent: "space-between" }}
    >
      {children}
      <Icon name="legacyLinkExternal" size={16} />
    </Link>
  );
};

export const useCellHref = ({
  cell,
  columnMeta,
  links,
}: {
  cell: Cell<Observation>;
  columnMeta: ColumnMeta;
  links: TableLinks;
}) => {
  const locale = useLocale();
  const href = getLinkHref(cell, links.baseUrl[locale], links.componentId);

  return isLinkedColumn({ links, locale, slugifiedId: columnMeta.slugifiedId })
    ? href || undefined
    : undefined;
};

export const isLinkedColumn = ({
  links,
  locale,
  slugifiedId,
}: {
  links: TableLinks;
  locale: keyof TableLinks["baseUrl"];
  slugifiedId: string;
}) => {
  return (
    links.enabled &&
    links.baseUrl[locale].trim() !== "" &&
    links.componentId.trim() !== "" &&
    links.targetComponentId.trim() !== "" &&
    getSlugifiedId(links.targetComponentId) === slugifiedId
  );
};
