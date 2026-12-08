// components/admin/admin-product/admin-product-crud.tsx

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
import {
  createProductAction,
  createProductVariantAction,
} from "@/server/actions/admin-products-actions";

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

export interface AdminVariantRow {
  id: string;
  sku: string;
  productName: string;
  priceOffset: number;
  isActive: boolean;
  createdAt: Date;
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

export function AdminProductCrud({
  products,
  variants,
  productTypes,
}: {
  products: AdminProductRow[];
  variants: AdminVariantRow[];
  productTypes: ProductTypeOption[];
}) {
  const productsCaptionId = React.useId();
  const variantsCaptionId = React.useId();
  const [productSort, setProductSort] = React.useState<{
    column: ProductSortColumn;
    direction: SortDirection;
  }>({ column: "name", direction: "ascending" });
  const [variantSort, setVariantSort] = React.useState<{
    column: VariantSortColumn;
    direction: SortDirection;
  }>({ column: "sku", direction: "ascending" });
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

  const handleProductSort = (column: ProductSortColumn, label: string) => {
    const next = nextSort(productSort, column);
    setProductSort(next);
    setSortStatus(
      `Produits triés par ${label}, ordre ${next.direction === "ascending" ? "croissant" : "décroissant"}.`,
    );
  };

  const handleVariantSort = (column: VariantSortColumn, label: string) => {
    const next = nextSort(variantSort, column);
    setVariantSort(next);
    setSortStatus(
      `Variants triés par ${label}, ordre ${next.direction === "ascending" ? "croissant" : "décroissant"}.`,
    );
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Création des nouveaux produits et des nouveaux variants</h2>
      <div role="status" className="sr-only">
        {sortStatus}
      </div>

      <Tabs defaultValue="crud">
        <TabsList label="Gestion des produits et des variants">
          <TabsTrigger value="crud">CRUD</TabsTrigger>
          <TabsTrigger value="products">Produit</TabsTrigger>
          <TabsTrigger value="variants">Variant</TabsTrigger>
        </TabsList>

        <TabsContent value="crud">
          <section className="space-y-4">
            <div className="rounded-md border border-cyan-400 bg-turquoise p-4">
              <h3 className="mb-3 font-bold text-cyan-500">CREATION D&apos;UN PRODUIT</h3>
              <form action={createProductAction} className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="label" htmlFor="product-name">Nom</label>
                  <input
                    id="product-name"
                    name="name"
                    type="text"
                    className="input input-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                    required
                    maxLength={200}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="product-sku">SKU</label>
                  <input
                    id="product-sku"
                    name="sku"
                    type="text"
                    className="input input-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                    required
                    maxLength={100}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="product-slug">Slug</label>
                  <input
                    id="product-slug"
                    name="slug"
                    type="text"
                    className="input input-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                    required
                    maxLength={200}
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="product-type">Type de produit</label>
                  <select
                    id="product-type"
                    name="productTypeId"
                    className="select select-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                    required
                    defaultValue=""
                    disabled={productTypes.length === 0}
                  >
                    <option value="">Sélectionner un type</option>
                    {productTypes.map((productType) => (
                      <option key={productType.id} value={productType.id}>
                        {productType.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="label" htmlFor="product-description">Description</label>
                  <textarea
                    id="product-description"
                    name="description"
                    className="textarea textarea-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                    rows={3}
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="label" htmlFor="product-images">Images du produit</label>
                  <input
                    id="product-images"
                    name="images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    multiple
                    className="file-input file-input-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                    aria-describedby="product-images-help"
                  />
                  <p id="product-images-help" className="mt-1 text-sm text-muted-foreground">
                    Jusqu&apos;à 8 images JPEG, PNG, WebP ou AVIF, 5 Mo maximum par image.
                  </p>
                </div>
                {productTypes.length === 0 && (
                  <p className="text-sm text-muted-foreground md:col-span-2">
                    Aucun type de produit actif n&apos;est disponible.
                  </p>
                )}
                <button
                  type="submit"
                  className="h-8 w-42 md:col-span-2 md:justify-self-start bg-cyan-400 text-white shadow-sm transition-all duration-300 hover:bg-rose-500 active:scale-95"
                  disabled={productTypes.length === 0}
                >
                  <span className="font-medium">
                    Créer ce produit
                  </span>
                </button>
              </form>
            </div>

            <div className="rounded-md border bg-card p-4">
              <h3 className="mb-3 font-medium">CREATION D&apos;UN VARIANT</h3>
              {eligibleProducts.length > 0 ? (
                <form action={createProductVariantAction} className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="variant-product">Produit</label>
                    <select
                      id="variant-product"
                      name="productId"
                      className="select select-bordered border-cyan-400 text-cyan-400 bg-cyan-100 w-full"
                      required
                      defaultValue=""
                    >
                      <option value="">Sélectionner un produit</option>
                      {eligibleProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="variant-sku">SKU</label>
                    <input
                      id="variant-sku"
                      name="sku"
                      type="text"
                      className="input input-bordered w-full"
                      placeholder="SKU"
                      required
                      maxLength={100}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="variant-attributes">Attributs (JSON)</label>
                    <textarea
                      id="variant-attributes"
                      name="attributes"
                      className="textarea textarea-bordered w-full"
                      rows={2}
                      placeholder='ex: {"color": "red"}'
                      defaultValue="{}"
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="variant-price-offset">Prix offset</label>
                    <input
                      id="variant-price-offset"
                      name="priceOffset"
                      type="number"
                      className="input input-bordered w-full"
                      step="1"
                      defaultValue="0"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label" htmlFor="variant-image">Image du variant</label>
                    <input
                      id="variant-image"
                      name="image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="file-input file-input-bordered w-full"
                      aria-describedby="variant-image-help"
                    />
                    <p id="variant-image-help" className="mt-1 text-sm text-muted-foreground">
                      JPEG, PNG, WebP ou AVIF, 5 Mo maximum.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary md:col-span-2 md:justify-self-start"
                  >
                    Créer le variant
                  </button>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Créez d&apos;abord un produit actif pour pouvoir lui associer un variant.
                </p>
              )}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="products">
          <TableRegion labelledBy={productsCaptionId}>
            <Table className="min-w-[900px]">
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

        <TabsContent value="variants">
          <TableRegion labelledBy={variantsCaptionId}>
            <Table className="min-w-[680px]">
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
      </Tabs>
    </div>
  );
}
