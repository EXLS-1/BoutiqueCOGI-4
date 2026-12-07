import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/components/ui/cn";

export interface TableRegionProps extends React.HTMLAttributes<HTMLDivElement> {
  labelledBy?: string;
}

/**
 * Conteneur accessible pour tableaux scrollables (focus clavier + sticky headers).
 */
export function TableRegion({
  className,
  labelledBy,
  children,
  ...props
}: TableRegionProps) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={labelledBy}
      className={cn(
        "w-full overflow-x-auto rounded-lg border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export const Table = React.forwardRef<
  HTMLTableElement,
  React.TableHTMLAttributes<HTMLTableElement>
>(({ className, ...props }, ref) => (
  <table
    ref={ref}
    className={cn("w-full border-separate border-spacing-0 text-left text-sm", className)}
    {...props}
  />
));
Table.displayName = "Table";

export const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn("sr-only", className)}
    {...props}
  />
));
TableCaption.displayName = "TableCaption";

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      "sticky top-0 z-10 bg-muted/95 text-xs font-medium uppercase tracking-wide text-muted-foreground backdrop-blur-xs",
      className,
    )}
    {...props}
  />
));
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn("divide-y divide-border", className)} {...props} />
));
TableBody.displayName = "TableBody";

export const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn(
      "transition-colors hover:bg-muted/40",
      className,
    )}
    {...props}
  />
));
TableRow.displayName = "TableRow";

export const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, scope = "col", ...props }, ref) => (
  <th
    ref={ref}
    scope={scope}
    className={cn(
      "border-b border-border px-3 py-2.5 text-left text-xs font-medium whitespace-nowrap text-muted-foreground",
      className,
    )}
    {...props}
  />
));
TableHead.displayName = "TableHead";

export type SortDirection = "ascending" | "descending";

export interface SortableTableHeadProps
  extends React.ThHTMLAttributes<HTMLTableCellElement> {
  label: string;
  active: boolean;
  direction?: SortDirection;
  onSort: () => void;
}

/**
 * En-tête de colonne triable conforme : <button type="button"> dans <th>,
 * aria-sort placé sur le <th> uniquement.
 */
export function SortableTableHead({
  label,
  active,
  direction,
  onSort,
  className,
  ...props
}: SortableTableHeadProps) {
  const descriptionId = React.useId();

  return (
    <th
      scope="col"
      aria-sort={active ? direction : undefined}
      className={cn(
        "border-b border-border p-0 text-left text-xs font-medium whitespace-nowrap text-muted-foreground",
        className,
      )}
      {...props}
    >
      <button
        type="button"
        onClick={onSort}
        aria-describedby={descriptionId}
        className="flex min-h-9 w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span>{label}</span>
        <span id={descriptionId} className="sr-only">Triable</span>
        {active ? (
          direction === "ascending" ? (
            <ArrowUp className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-40" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}

export const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn("border-b border-border/60 px-3 py-2.5 align-middle text-sm", className)}
    {...props}
  />
));
TableCell.displayName = "TableCell";
