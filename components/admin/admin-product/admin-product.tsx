// components/admin/admin-product/admin-product.tsx
// AdminProduct component - handles product display table and product creation form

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface AdminProductRow {
  id: string;
  name: string;
  sku: string;
  slug: string;
  categoryName: string | null;
  productTypeLabel: string;
  variantCount: number;
  status: string;
  createdAt: Date;
  isArchived: boolean;
  isDeleted: boolean;
}

export interface ProductTypeOption {
  id: string;
  label: string;
}

type ProductSortColumn =
  | "name"
  | "sku"
  | "slug"
  | "category"
  | "productType"
  | "variantCount"
  | "status"
  | "createdAt";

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

export function AdminProduct({
  products,
  productTypes,
}: {
  products: AdminProductRow[];
  productTypes: ProductTypeOption[];
}) {
  const productsCaptionId = React.useId();
  const [productSort, setProductSort] = React.useState<{
    column: ProductSortColumn;
    direction: SortDirection;
  }>({ column: "name", direction: "ascending" });
  const [sortStatus, setSortStatus] = React.useState("");

  const eligibleProducts = products.filter(
    (product) => !product.isArchived && !product.isDeleted,
  );
  const sortedProducts = sortRows(products, productSort.column, productSort.direction, (product, column) => {
    switch (column) {
      case "name":
        return product.name;
      case "sku":
        return product.sku;
      case "slug":
        return product.slug;
      case "category":
        return product.categoryName ?? "";
      case "productType":
        return product.productTypeLabel;
      case "variantCount":
        return product.variantCount;
      case "status":
        return product.isDeleted ? "Supprimé" : product.isArchived ? "Archivé" : product.status;
      case "createdAt":
        return product.createdAt;
    }
  });

  const handleProductSort = (column: ProductSortColumn, label: string) => {
    const next = nextSort(productSort, column);
    setProductSort(next);
    setSortStatus(
      `Produits triés par ${label}, ordre ${next.direction === "ascending" ? "croissant" : "décroissant"}.`,
    );
  };

  return (
    <TabsContent value="products">
      <TableRegion labelledBy={productsCaptionId}>
        <Table className="min-w-225">
          <TableCaption id={productsCaptionId}>Récapitulatif de tous les produits</TableCaption>
          <TableHeader>
            <TableRow>
              <SortableTableHead label="Nom" active={productSort.column === "name"} direction={productSort.direction} onSort={() => handleProductSort("name", "Nom")} />
              <SortableTableHead label="SKU" active={productSort.column === "sku"} direction={productSort.direction} onSort={() => handleProductSort("sku", "SKU")} />
              <SortableTableHead label="Slug" active={productSort.column === "slug"} direction={productSort.direction} onSort={() => handleProductSort("slug", "Slug")} />
              <SortableTableHead label="Catégorie" active={productSort.column === "category"} direction={productSort.direction} onSort={() => handleProductSort("category", "Catégorie")} />
              <SortableTableHead label="Type" active={productSort.column === "productType"} direction={productSort.direction} onSort={() => handleProductSort("productType", "Type")} />
              <SortableTableHead label="Variants" active={productSort.column === "variantCount"} direction={productSort.direction} onSort={() => handleProductSort("variantCount", "Variants")} />
              <SortableTableHead label="Statut" active={productSort.column === "status"} direction={productSort.direction} onSort={() => handleProductSort("status", "Statut")} />
              <SortableTableHead label="Créé le" active={productSort.column === "createdAt"} direction={productSort.direction} onSort={() => handleProductSort("createdAt", "Date de création")} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedProducts.map((product) => (
              <TableRow key={product.id}>
                <TableHead scope="row" className="text-foreground">{product.name}</TableHead>
                <TableCell>{product.sku}</TableCell>
                <TableCell>{product.slug}</TableCell>
                <TableCell>{product.categoryName ?? "—"}</TableCell>
                <TableCell>{product.productTypeLabel}</TableCell>
                <TableCell>{product.variantCount}</TableCell>
                <TableCell>
                  {product.isDeleted ? "Supprimé" : product.isArchived ? "Archivé" : product.status}
                </TableCell>
                <TableCell>{product.createdAt.toLocaleDateString("fr-FR")}</TableCell>
              </TableRow>
            ))}
            {products.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  Aucun produit.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableRegion>
    </TabsContent>
  );
}