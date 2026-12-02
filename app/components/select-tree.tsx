import { plural, t, Trans } from "@lingui/macro";
import MUITreeItem, {
  TreeItemContentClassKey,
  TreeItemProps,
  useTreeItem,
} from "@mui/lab/TreeItem";
import TreeView, { TreeViewProps } from "@mui/lab/TreeView";
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  Input,
  Popover,
  PopoverActions,
  Select,
  SelectProps,
  TextFieldProps,
  Theme,
  Typography,
  useControlled,
} from "@mui/material";
import { makeStyles } from "@mui/styles";
import { useId } from "@reach/auto-id";
import clsx from "clsx";
import escapeRegExp from "lodash/escapeRegExp";
import isEqual from "lodash/isEqual";
import {
  ForwardedRef,
  forwardRef,
  type KeyboardEvent,
  type MouseEvent,
  MouseEventHandler,
  ReactNode,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Flex } from "@/components/flex";
import { Label, selectSizeToTypography } from "@/components/form";
import { LiveRegion } from "@/components/live-region";
import {
  HIDE_NATIVE_TRUNCATION_TOOLTIP,
  OverflowTooltip,
} from "@/components/overflow-tooltip";
import { FIELD_VALUE_NONE } from "@/configurator/constants";
import { HierarchyValue } from "@/domain/data";
import { Icon } from "@/icons";
import SvgIcChevronRight from "@/icons/components/IcChevronRight";
import { flattenTree, pruneTree } from "@/rdf/tree-utils";
import {
  FOCUS_OUTLINE_INSET,
  FOCUS_VISIBLE_WITHIN_FIELD,
} from "@/themes/focus";
import { useEvent } from "@/utils/use-event";

const useTreeItemStyles = makeStyles({
  // Necessary to use $content below
  content: {},
  root: {
    "&:hover > div > $iconContainer": {
      opacity: 1,
    },
    "--depth": 1,
    "& &": {
      "--depth": 2,
    },
    "& & &": {
      "--depth": 3,
    },
    "& & & &": {
      "--depth": 4,
    },
    "& & & & &": {
      "--depth": 5,
    },
    "& $content": {
      paddingLeft: "calc(var(--depth) * 10px)",
    },
  },
  iconContainer: {
    opacity: 0.5,
  },
  group: {
    // The padding is done on the content inside the row for the hover
    // effect to extend until the edge of the popover
    marginLeft: 0,
  },
});

const useCustomTreeItemStyles = makeStyles<Theme, { selectable?: boolean }>(
  (theme) => ({
    action: {
      marginLeft: theme.spacing(2),
      color: theme.palette.text.secondary,
      lineHeight: 0,
      transform: "translateX(0)",
      transition: "transform 0.3s ease, color 0.3s ease",

      "&:hover": {
        color: theme.palette.primary.main,
      },
    },
    root: {
      "&:hover": {
        "& $action": {
          transform: "translateX(0)",
        },
      },
    },
    checkIcon: {
      marginLeft: theme.spacing(2),
      marginRight: theme.spacing(1),
    },
  })
);

const TreeItemContent = forwardRef<
  unknown,
  {
    classes: Record<TreeItemContentClassKey, string>;
    className?: string;
    displayIcon?: ReactNode;
    expansionIcon?: ReactNode;
    size?: SelectProps["size"];
    icon?: ReactNode;
    label?: ReactNode;
    onClick?: MouseEventHandler;
    nodeId: string;
    onMouseDown?: MouseEventHandler;
    "data-selectable"?: boolean;
    "data-children"?: boolean;
    "data-multi"?: boolean;
    "data-item-click"?: (nodeId: string) => void;
    "data-is-selected"?: boolean;
  }
>(function TreeItemContent(props, ref) {
  const {
    classes,
    className,
    displayIcon,
    expansionIcon,
    size = "sm",
    icon: iconProp,
    label,
    nodeId,
    onClick,
    children,
    onMouseDown,
    ...other
  } = props;

  const hasChildren = other["data-children"];
  const selectable = other["data-selectable"] !== false;
  const isMulti = other["data-multi"] === true;
  const handleItemClick = other["data-item-click"];
  const isSelectedInMulti = other["data-is-selected"] === true;

  const {
    disabled,
    expanded,
    selected,
    focused,
    handleExpansion,
    handleSelection,
    preventSelection,
  } = useTreeItem(nodeId);

  const icon = iconProp || expansionIcon || displayIcon;

  const handleMouseDown = useEvent((e: MouseEvent) => {
    preventSelection(e);

    if (onMouseDown) {
      onMouseDown(e);
    }
  });

  const ownClasses = useCustomTreeItemStyles({
    selectable,
  });

  const handleClickLabel = useEvent((e: MouseEvent) => {
    if (!e.defaultPrevented) {
      handleExpansion(e);
    }
  });

  const handleSelect = useEvent((e: MouseEvent) => {
    e.preventDefault();

    if (selectable === false) {
      return;
    }

    preventSelection(e);

    if (isMulti && handleItemClick) {
      // For multi-select, use our custom handler
      handleItemClick(nodeId);
    } else {
      handleSelection(e);
      if (onClick) {
        onClick(e);
      }
    }
  });

  return (
    <div
      className={clsx(className, classes.root, ownClasses.root, {
        [classes.expanded]: expanded,
        [classes.selected]: selected,
        [classes.focused]: focused,
        [classes.disabled]: disabled,
      })}
      onMouseDown={handleMouseDown}
      onClick={selectable && !hasChildren ? handleSelect : handleClickLabel}
      ref={ref as ForwardedRef<HTMLDivElement>}
      {...other}
    >
      <div className={clsx(classes.iconContainer)}>{icon}</div>
      <div className={classes.label}>
        <Typography
          variant={selectSizeToTypography[size]}
          component="span"
          sx={{ display: "inline-block", maxWidth: "100%" }}
        >
          {label}
        </Typography>
        {selectable && hasChildren ? (
          <div aria-hidden className={ownClasses.action} onClick={handleSelect}>
            <Typography variant={selectSizeToTypography[size]} component="span">
              <Trans id="controls.tree.select-value">Select</Trans>
            </Typography>
          </div>
        ) : null}
      </div>
      {isMulti && selectable && isSelectedInMulti ? (
        <div className={ownClasses.checkIcon}>
          <Icon name="checkmark" size={20} />
        </div>
      ) : selected && !isMulti ? (
        <div className={ownClasses.checkIcon}>
          <Icon name="checkmark" size={20} />
        </div>
      ) : null}
    </div>
  );
});

const TreeItem = (props: TreeItemProps) => {
  return <MUITreeItem {...props} ContentComponent={TreeItemContent} />;
};

export type TreeHierarchyValue = Omit<
  HierarchyValue,
  "depth" | "dimensionId" | "children"
> & {
  selectable?: boolean;
  children?: TreeHierarchyValue[];
};

export type Tree = TreeHierarchyValue[];

type NodeId = string;

export type SelectTreeProps = {
  id?: string;
  size?: SelectProps["size"];
  isMulti?: boolean;
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  options: Tree;
  value?: NodeId | NodeId[];
  label?: ReactNode;
  onChange: (e: { target: { value: NodeId | NodeId[] } }) => void;
  sideControls?: ReactNode;
  disabled?: boolean;
  readOnly?: boolean;

  // Controlled input value
  inputValue?: string;
  onChangeInputValue?: (value: string) => void;
};

const OPEN_KEYS = new Set(["Enter", " ", "ArrowDown", "ArrowUp"]);

/** Matches labels where any word starts with the search value. */
const getSearchRegExp = (value: string) => {
  return new RegExp(`(^|\\s)${escapeRegExp(value)}`, "i");
};

const getFilteredOptions = (options: Tree, value: string) => {
  const rx = getSearchRegExp(value);

  return value === "" ? options : pruneTree(options, (d) => rx.test(d.label));
};

/**
 * Manages business logic for a select tree with search functionality
 *
 * When searching, the tree is automatically expanded
 */
export const useSelectTree = ({
  value,
  options,
  inputValue: controlledInputValue,
  onChangeInputValue,
}: Pick<
  SelectTreeProps,
  "value" | "options" | "inputValue" | "onChangeInputValue"
>) => {
  const [inputValue, setInputValue_] = useControlled({
    name: "SelectTree",
    state: "inputValue",
    controlled: controlledInputValue,
    default: "",
  });

  const setInputValue = useEvent((value: string) => {
    setInputValue_(value);
    onChangeInputValue?.(value);
  });

  const optionsRef = useRef(options);
  const [filteredOptions_, setFilteredOptions] = useState<Tree>([]);

  // Trick to get filteredOptions updated synchronously
  const filteredOptions =
    optionsRef.current !== options ? options : filteredOptions_;

  optionsRef.current = options;

  useEffect(() => {
    setFilteredOptions(options);
  }, [options]);

  const parentsByValue = useMemo(() => getParentsByValue(options), [options]);

  const defaultExpanded = useMemo(() => {
    if (
      (!value || (Array.isArray(value) && value.length === 0)) &&
      options.length > 0
    ) {
      return options[0].value ? [options[0].value] : [];
    }

    const values = Array.isArray(value) ? value : value ? [value] : [];
    const res = [...values];

    for (const v of values) {
      let cur = v;
      while (cur && parentsByValue[cur]) {
        res.push(parentsByValue[cur]);
        cur = parentsByValue[cur];
      }
    }

    return Array.from(new Set(res));
  }, [value, options, parentsByValue]);

  const [expanded, setExpanded] = useState(defaultExpanded);

  const handleInputChange: TextFieldProps["onChange"] = useEvent((ev) => {
    const value = ev.currentTarget.value;
    setInputValue(value);
    const filteredOptions = getFilteredOptions(options, value);
    setFilteredOptions(filteredOptions);
    setExpanded((curExpanded) => {
      const newExpanded = Array.from(
        new Set([
          ...curExpanded,
          ...flattenTree(filteredOptions).map((v) => v.value),
        ])
      );
      return newExpanded;
    });
  });

  const handleNodeToggle: TreeViewProps["onNodeToggle"] = useEvent(
    (_ev, nodeIds) => {
      setExpanded(nodeIds);
    }
  );

  const handleClickResetInput = useEvent(() => {
    const newValue = "";
    setInputValue(newValue);
    setFilteredOptions(getFilteredOptions(options, newValue));
    setExpanded(defaultExpanded);
  });

  return {
    inputValue,
    setInputValue,
    filteredOptions,
    setFilteredOptions,
    expanded,
    setExpanded,
    handleInputChange,
    handleNodeToggle,
    handleClickResetInput,
    defaultExpanded,
  };
};

const getParentsByValue = (tree: Tree) => {
  const parents: Record<NodeId, NodeId> = {};

  for (const node of flattenTree(tree)) {
    for (const child of node.children ?? []) {
      parents[child.value] = node.value;
    }
  }

  return parents;
};

export const SelectTree = ({
  size = "sm",
  label,
  options,
  value,
  onChange,
  disabled,
  readOnly,
  sideControls,
  onOpen,
  onClose,
  open,
  id,
  isMulti = false,
}: SelectTreeProps) => {
  const generatedId = useId();
  const triggerId = id ?? `select-tree-${generatedId}`;
  const labelId = label ? `${triggerId}-label` : undefined;
  const dialogId = `${triggerId}-dialog`;
  const [openState, setOpenState] = useState(false);
  const isOpen = open ?? openState;
  const [minMenuWidth, setMinMenuWidth] = useState<number>();

  const {
    inputValue,
    setInputValue,
    filteredOptions,
    setFilteredOptions,
    expanded,
    setExpanded,
    handleInputChange,
    handleNodeToggle,
    handleClickResetInput,
    defaultExpanded,
  } = useSelectTree({ value, options });

  const menuRef = useRef<PopoverActions>(null);
  const inputRef = useRef<HTMLDivElement>();

  const labelsByValue = useMemo(() => {
    return Object.fromEntries(
      flattenTree(options).map((node) => [node.value, node.label])
    );
  }, [options]);

  const nonSelectableValues = useMemo(() => {
    return new Set(
      flattenTree(options)
        .filter((node) => node.selectable === false)
        .map((node) => node.value)
    );
  }, [options]);

  const resultsCount = useMemo(() => {
    const rx = getSearchRegExp(inputValue);

    return flattenTree(filteredOptions).filter(
      (node) => node.value !== FIELD_VALUE_NONE && rx.test(node.label)
    ).length;
  }, [filteredOptions, inputValue]);

  const handleOpen = useEvent(() => {
    if (disabled || readOnly) {
      return;
    }

    inputRef.current
      ?.querySelector<HTMLElement>(`[aria-haspopup="dialog"]`)
      ?.focus();
    setExpanded(defaultExpanded);
    setOpenState(true);
    setMinMenuWidth(inputRef.current?.clientLeft);
    onOpen?.();
  });

  const handleClose = useEvent(() => {
    setOpenState(false);
    setInputValue("");
    setFilteredOptions(getFilteredOptions(options, ""));
    setExpanded(defaultExpanded);
    onClose?.();
  });

  const handleNodeSelect = useEvent((_: SyntheticEvent, v: NodeId) => {
    if (nonSelectableValues.has(v)) {
      return;
    }

    onChange({ target: { value: v } });
    handleClose();
  });

  const handleMultiNodeSelect = useEvent((_: SyntheticEvent, ids: NodeId[]) => {
    const currentValues = value as NodeId[];
    const addedIds = ids.filter((id) => !currentValues.includes(id));

    if (addedIds.length === 1 && addedIds[0] === FIELD_VALUE_NONE) {
      onChange({ target: { value: [] } });
      return;
    }

    const nextValues = ids.filter(
      (id) =>
        id !== FIELD_VALUE_NONE &&
        (currentValues.includes(id) || !nonSelectableValues.has(id))
    );

    if (!isEqual(nextValues, currentValues)) {
      onChange({ target: { value: nextValues } });
    }
  });

  const handleItemClick = useEvent((v: NodeId) => {
    if (isMulti) {
      if (v === FIELD_VALUE_NONE) {
        onChange({ target: { value: [] } });
        return;
      }

      const currentValues = value as NodeId[];
      const newValues = currentValues.includes(v)
        ? currentValues.filter((id) => id !== v)
        : [...currentValues, v];
      onChange({ target: { value: newValues } });
    } else {
      onChange({ target: { value: v } });
      handleClose();
    }
  });

  const treeItemClasses = useTreeItemStyles();
  const treeItemTransitionProps = useMemo(
    () => ({
      onEntered: () => {
        menuRef.current?.updatePosition();
      },
      onExited: () => {
        menuRef.current?.updatePosition();
      },
    }),
    []
  );
  const renderTreeContent = useCallback(
    (nodesData: Tree) => {
      return (
        <>
          {nodesData.map(
            ({ value: nodeValue, label, children, selectable }) => {
              return (
                <TreeItem
                  key={nodeValue}
                  nodeId={nodeValue}
                  defaultExpanded={defaultExpanded}
                  label={label}
                  size={size}
                  expandIcon={
                    children && children.length > 0 ? (
                      <SvgIcChevronRight />
                    ) : null
                  }
                  classes={treeItemClasses}
                  TransitionComponent={Collapse}
                  TransitionProps={treeItemTransitionProps}
                  ContentProps={{
                    // @ts-expect-error - TS says we cannot put a data attribute
                    // on the HTML element, but we know we can.
                    "data-selectable": selectable,
                    "data-children": children && children.length > 0,
                    "data-multi": isMulti,
                    "data-item-click": isMulti ? handleItemClick : undefined,
                    "data-is-selected": isMulti
                      ? (value as NodeId[]).includes(nodeValue)
                      : undefined,
                  }}
                >
                  {children ? renderTreeContent(children) : null}
                </TreeItem>
              );
            }
          )}
        </>
      );
    },
    [
      defaultExpanded,
      size,
      treeItemClasses,
      treeItemTransitionProps,
      isMulti,
      handleItemClick,
      value,
    ]
  );

  const paperProps = useMemo(
    () => ({
      id: dialogId,
      role: "dialog",
      "aria-modal": true,
      "aria-labelledby": labelId,
      sx: {
        minWidth: minMenuWidth ?? 0,
        maxWidth: "min(400px, calc(100% - 32px))",
        boxShadow: 3,
      },
    }),
    [minMenuWidth, dialogId, labelId]
  );

  const menuTransitionProps = useMemo(
    () => ({
      /**
       * Adds transition for top, as we need to reposition the paper when a node is toggled.
       * This needs to be done like this since the Grow transition component imperatively
       * changes the node.style.transition on entering.
       */
      onEnter: (node: HTMLElement, isAppearing: boolean) => {
        if (isAppearing) {
          node.style.transition = `${node.style.transition}, top 158ms cubic-bezier(0.4, 0, 0.2, 1)`;
        }
      },
    }),
    []
  );

  const treeRef = useRef();
  const handleKeyDown = useEvent((e: KeyboardEvent<HTMLDivElement>) => {
    if (OPEN_KEYS.has(e.key)) {
      e.preventDefault();
      handleOpen();
    }
  });

  useEffect(() => {
    const inputNode = inputRef.current;
    if (inputNode) {
      setMinMenuWidth(inputNode.clientWidth);
    }
  }, [open]);

  const singleValueLabel =
    !isMulti && value ? labelsByValue[value as string] : undefined;

  return (
    <div>
      {label && (
        <Label
          id={labelId}
          sx={{ display: "flex", alignItems: "center", mb: 1 }}
        >
          {label}
        </Label>
      )}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <OverflowTooltip
          arrow
          title={singleValueLabel ?? ""}
          overflowSelector=".MuiSelect-select .MuiTypography-root"
          suppressed={isOpen}
        >
          <Select
            ref={inputRef}
            id={triggerId}
            name={triggerId}
            labelId={labelId}
            size={size}
            disabled={disabled}
            readOnly
            displayEmpty
            SelectDisplayProps={{
              role: "button",
              "aria-haspopup": "dialog",
              "aria-expanded": isOpen,
              "aria-controls": isOpen ? dialogId : undefined,
              "aria-disabled": disabled || readOnly || undefined,
              onKeyDown: handleKeyDown,
            }}
            value={
              isMulti
                ? (value as NodeId[]).length > 0
                  ? (value as NodeId[]).join(",")
                  : ""
                : singleValueLabel
            }
            onClick={handleOpen}
            renderValue={() => {
              if (isMulti && Array.isArray(value) && value.length > 0) {
                return (
                  <Flex
                    sx={{
                      flexWrap: "nowrap",
                      gap: 0.5,
                      overflowX: "auto",
                      maxWidth: "calc(100% - 32px)",
                      py: 2,
                    }}
                  >
                    {value.map((nodeId) => (
                      <Chip
                        key={nodeId}
                        label={
                          <Box
                            sx={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 0.5,
                              py: 1,
                              maxWidth: "100%",
                              overflow: "hidden",
                            }}
                          >
                            <Typography
                              variant={selectSizeToTypography[size]}
                              component="span"
                              sx={{
                                lineHeight: 1,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                minWidth: 0,
                              }}
                            >
                              {labelsByValue[nodeId]}
                            </Typography>
                          </Box>
                        }
                        size="small"
                        tabIndex={-1}
                        deleteIcon={<Icon name="close" size={16} />}
                        onDelete={(e) => {
                          e.stopPropagation();

                          if (readOnly) {
                            return;
                          }

                          const newValues = value.filter((v) => v !== nodeId);
                          onChange({ target: { value: newValues } });
                        }}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        sx={{
                          maxWidth: "100% !important",
                          height: "fit-content",
                          mr: 0.5,
                          px: 1,
                          py: 0.25,
                          backgroundColor: "#F0F4F7",

                          "&:hover": {
                            backgroundColor: "cobalt.100",
                          },

                          "& .MuiChip-deleteIcon": {
                            color: "text.primary",
                            transition: "color 0.2s ease",
                          },
                        }}
                      />
                    ))}
                  </Flex>
                );
              }
              if (isMulti && Array.isArray(value) && value.length === 0) {
                return (
                  <Trans id="controls.dimensionvalue.select">
                    Select filter
                  </Trans>
                );
              }

              return (
                <Typography
                  variant={selectSizeToTypography[size]}
                  component="span"
                  sx={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    display: "block",
                    ...HIDE_NATIVE_TRUNCATION_TOOLTIP,
                  }}
                >
                  {singleValueLabel}
                </Typography>
              );
            }}
            sx={{
              "& svg": {
                // Force icon rotation, as the Select is read only to keep the styling,
                // but allow of rendering custom tree menu.
                transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
              },
              ...(isMulti && {
                "& .MuiSelect-select.MuiInputBase-input.MuiOutlinedInput-input":
                  {
                    display: "flex",
                    alignItems: "center",
                    height: 40,
                    minHeight: 0,
                    padding: "0px 16px !important",
                  },

                "&:hover": {
                  "& .MuiSelect-select": {
                    backgroundColor: "transparent",
                  },
                },
              }),
            }}
          />
        </OverflowTooltip>
        {sideControls}
      </Box>
      <Popover
        anchorEl={inputRef.current}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "left",
        }}
        open={isOpen}
        onClose={handleClose}
        action={menuRef}
        slotProps={{ paper: paperProps }}
        TransitionProps={menuTransitionProps}
      >
        <Input
          size="sm"
          value={inputValue}
          autoFocus
          startAdornment={<Icon name="search" size={18} />}
          inputProps={{
            "aria-label": t({
              id: "controls.select-tree.search",
              message: "Search",
            }),
          }}
          endAdornment={
            <IconButton
              size="small"
              aria-label={t({
                id: "controls.search.clear",
                message: "Clear search field",
              })}
              onClick={handleClickResetInput}
            >
              <Icon name="close" size={16} />
            </IconButton>
          }
          onChange={handleInputChange}
          sx={{
            px: 2,
            py: 1,
            // The dialog clips anything outside its edges.
            [FOCUS_VISIBLE_WITHIN_FIELD]: FOCUS_OUTLINE_INSET,

            "& .MuiInput-input": {
              px: 1,
            },
          }}
        />
        {filteredOptions.length === 0 ? (
          <Typography
            variant={selectSizeToTypography[size]}
            component="p"
            sx={{ py: 2, textAlign: "center" }}
          >
            <Trans id="No results">No results</Trans>
          </Typography>
        ) : (
          // @ts-ignore
          <TreeView
            ref={treeRef}
            aria-labelledby={labelId}
            multiSelect={isMulti}
            selected={value}
            expanded={expanded}
            onNodeToggle={handleNodeToggle}
            onNodeSelect={isMulti ? handleMultiNodeSelect : handleNodeSelect}
            sx={{
              "&:focus-visible": { outline: "none" },
              "&:focus-visible .MuiTreeItem-content.Mui-focused":
                FOCUS_OUTLINE_INSET,
            }}
          >
            {renderTreeContent(filteredOptions)}
          </TreeView>
        )}
        <LiveRegion
          message={
            inputValue
              ? t({
                  id: "controls.select-tree.results",
                  message: plural(resultsCount, {
                    0: "No results",
                    one: "# result",
                    other: "# results",
                  }),
                })
              : ""
          }
        />
      </Popover>
    </div>
  );
};
