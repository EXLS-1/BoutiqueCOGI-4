// components/admin/admin-product/admin-product-variant.tsx
// AdminProductVariant component - handles variant display table and variant creation form

"use client";

import * as React from "react";
import {
  SortableTableHead,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRegion,
  TableRow,
  type SortDirection,
} from "@/components/ui/table";
import { TabsContent } from "@/components/ui/tabs";

export interface AdminVariantRow {
  id: string;
  sku: string;
  productName: string;
  priceOffset: number;
  isActive: boolean;
  createdAt: Date;
}

type VariantSortColumn = "sku" | "product" | "priceOffset" | "status" | "createdAt";

const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

function compareSortValues(a: string | number | Date, b: string | number | Date) {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

function sortRows<T, K extends string>(
  rows: T[],
  column: K,
  direction: SortDirection,
  getValue: (row: T, column: K) => string | number | Date,
) {
  const factor = direction === "ascending" ? 1 : -1;
  return [...rows].sort(
    (a, b) => factor * compareSortValues(getValue(a, column), getValue(b, column)),
  );
}

function nextSort<K extends string>(
  current: { column: K; direction: SortDirection },
  column: K,
): { column: K; direction: SortDirection } {
  return {
    column,
    direction:
      current.column === column && current.direction === "ascending"
        ? "descending"
        : "ascending",
  };
}

export function AdminProductVariant({
  variants,
}: {
  variants: AdminVariantRow[];
  products: unknown[];
}) {
  const variantsCaptionId = React.useId();
  const [variantSort, setVariantSort] = React.useState<{
    column: VariantSortColumn;
    direction: SortDirection;
  }>({ column: "sku", direction: "ascending" });
  const [sortStatus, setSortStatus] = React.useState("");

  const sortedVariants = sortRows(variants, variantSort.column, variantSort.direction, (variant, column) => {
    switch (column) {
      case "sku":
        return variant.sku;
      case "product":
        return variant.productName;
      case "priceOffset":
        return variant.priceOffset;
      case "status":
        return variant.isActive ? "Actif" : "Inactif";
      case "createdAt":
        return variant.createdAt;
    }
  });

  const handleVariantSort = (column: VariantSortColumn, label: string) => {
    const next = nextSort(variantSort, column);
    setVariantSort(next);
    setSortStatus(
      `Variants triés par ${label}, ordre ${next.direction === "ascending" ? "croissant" : "décroissant"}.`,
    );
  };

  return (
    <TabsContent value="variants">
      <p role="status" aria-live="polite" className="sr-only">
        {sortStatus}
      </p>
      <TableRegion labelledBy={variantsCaptionId}>
        <Table className="min-w-170">
          <TableCaption id={variantsCaptionId}>Récapitulatif de tous les variants</TableCaption>
          <TableHeader>
            <TableRow>
              <SortableTableHead label="SKU" active={variantSort.column === "sku"} direction={variantSort.direction} onSort={() => handleVariantSort("sku", "SKU")} />
              <SortableTableHead label="Produit" active={variantSort.column === "product"} direction={variantSort.direction} onSort={() => handleVariantSort("product", "Produit")} />
              <SortableTableHead label="Prix offset" active={variantSort.column === "priceOffset"} direction={variantSort.direction} onSort={() => handleVariantSort("priceOffset", "Prix offset")} />
              <SortableTableHead label="Statut" active={variantSort.column === "status"} direction={variantSort.direction} onSort={() => handleVariantSort("status", "Statut")} />
              <SortableTableHead label="Créé le" active={variantSort.column === "createdAt"} direction={variantSort.direction} onSort={() => handleVariantSort("createdAt", "Date de création")} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedVariants.map((variant) => (
              <TableRow key={variant.id}>
                <TableHead scope="row" className="text-foreground">{variant.sku}</TableHead>
                <TableCell>{variant.productName}</TableCell>
                <TableCell>{variant.priceOffset}</TableCell>
                <TableCell>{variant.isActive ? "Actif" : "Inactif"}</TableCell>
                <TableCell>{variant.createdAt.toLocaleDateString("fr-FR")}</TableCell>
              </TableRow>
            ))}
            {variants.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Aucun variant.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableRegion>
    </TabsContent>
  );
}