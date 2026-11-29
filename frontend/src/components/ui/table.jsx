"use client";;
import { cn } from "@/lib/utils";

/**
 * The table, in a container that scrolls it sideways when it's wider. A
 * `tabIndex` is the container's (`0` lets a keyboard scroll it): focusable,
 * it's a region named as the table is (`aria-label`, `aria-labelledby`).
 * `dir` is set on both, so a right-to-left table that overflows starts
 * scrolled to its first column.
 */
export const Table = (props) => {
  const { className, tabIndex, ...rest } = props;
  const region =
    tabIndex !== undefined && (rest["aria-label"] || rest["aria-labelledby"])
      ? {
          "aria-label": rest["aria-label"],
          "aria-labelledby": rest["aria-labelledby"],
          role: "region",
        }
      : {};

  return (
    <div
      className="relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      data-slot="table-container"
      dir={rest.dir}
      tabIndex={tabIndex}
      {...region}
    >
      <table
        className={cn("w-full caption-bottom text-sm", className)}
        data-slot="table"
        {...rest}
      />
    </div>
  );
};

export const TableHeader = (props) => {
  const { className, ...rest } = props;

  return (
    <thead
      className={cn("[&_tr]:border-b [&_tr]:border-border bg-subtle/60", className)}
      data-slot="table-header"
      {...rest}
    />
  );
};

export const TableBody = (props) => {
  const { className, ...rest } = props;

  return (
    <tbody
      className={cn("[&_tr:last-child]:border-0", className)}
      data-slot="table-body"
      {...rest}
    />
  );
};

export const TableFooter = (props) => {
  const { className, ...rest } = props;

  return (
    <tfoot
      className={cn("bg-subtle/50 border-t border-border font-medium [&>tr]:last:border-b-0", className)}
      data-slot="table-footer"
      {...rest}
    />
  );
};

export const TableRow = (props) => {
  const { className, ...rest } = props;

  return (
    <tr
      className={cn("hover:bg-subtle/50 data-[state=selected]:bg-subtle border-b border-border transition-colors has-aria-expanded:bg-subtle/50", className)}
      data-slot="table-row"
      {...rest}
    />
  );
};

export const TableHead = (props) => {
  const { className, ...rest } = props;

  return (
    <th
      className={cn("text-muted-foreground h-11 px-3 text-start align-middle text-[0.72rem] font-bold tracking-[0.06em] uppercase whitespace-nowrap [&:has([role=checkbox])]:pe-0", className)}
      data-slot="table-head"
      {...rest}
    />
  );
};

export const TableCell = (props) => {
  const { className, ...rest } = props;

  return (
    <td
      className={cn("px-3 py-3 align-middle whitespace-nowrap [&:has([role=checkbox])]:pe-0", className)}
      data-slot="table-cell"
      {...rest}
    />
  );
};

export const TableCaption = (props) => {
  const { className, ...rest } = props;

  return (
    <caption
      className={cn("text-muted-foreground mt-4 text-sm", className)}
      data-slot="table-caption"
      {...rest}
    />
  );
};
