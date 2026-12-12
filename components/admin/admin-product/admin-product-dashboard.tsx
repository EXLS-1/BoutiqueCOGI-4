"use client";

import * as React from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRegion,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AdminProductRow,
  AdminVariantRow,
  ProductTypeOption,
} from "@/components/admin/admin-product/admin-product-crud";

export interface AdminProductCategoryRow {
  id: string;
  name: string;
  slug: string;
  parentName: string | null;
  productCount: number;
  catalogCount: number;
  isNavigable: boolean;
  isDeleted: boolean;
}

export interface AdminProductCatalogRow {
  id: string;
  name: string;
  categoryName: string | null;
  productCount: number;
  isActive: boolean;
}

interface AdminDashboardProductProps {
  products: AdminProductRow[];
  variants: AdminVariantRow[];
  productTypes: ProductTypeOption[];
  categories: AdminProductCategoryRow[];
  catalogs: AdminProductCatalogRow[];
  variantTools: React.ReactNode;
}

const dateFormatter = new Intl.DateTimeFormat("fr-FR");

function formatProductStatus(product: AdminProductRow) {
  if (product.isDeleted) return "Supprimé";
  if (product.isArchived) return "Archivé";
  return product.status;
}

function PaginationControls({
  page,
  pageCount,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground" aria-live="polite">
        {firstItem}–{lastItem} sur {total}
      </p>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-muted-foreground">
          Lignes
          <select
            className="select select-bordered"
            aria-label="Nombre de lignes par page"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {[10, 25, 50].map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Précédent
        </button>
        <span aria-label={`Page ${page} sur ${pageCount}`}>
          {page} / {pageCount}
        </span>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Suivant
        </button>
      </div>
    </div>
  );
}

function usePagedRows<T>(rows: T[]) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));

  return {
    page,
    pageSize,
    pageCount,
    pageRows: rows.slice((page - 1) * pageSize, page * pageSize),
    setPage,
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
  };
}

function ProductsPanel({
  products,
  productTypes,
}: {
  products: AdminProductRow[];
  productTypes: ProductTypeOption[];
}) {
  const captionId = React.useId();
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [productType, setProductType] = React.useState("");
  const [status, setStatus] = React.useState("");
  const statusOptions = Array.from(new Set(products.map((product) => product.status))).sort(
    (a, b) => a.localeCompare(b, "fr"),
  );
  const productTypeOptions = Array.from(
    new Set([
      ...productTypes.map((option) => option.label),
      ...products.map((product) => product.productTypeLabel),
    ]),
  ).sort((a, b) => a.localeCompare(b, "fr"));
  const filteredProducts = React.useMemo(
    () =>
      products.filter((product) => {
        const query = search.trim().toLocaleLowerCase("fr");
        const matchesSearch =
          !query ||
          [product.name, product.sku, product.slug]
            .some((value) => value.toLocaleLowerCase("fr").includes(query));
        const matchesCategory = !category || product.categoryName === category;
        const matchesType = !productType || product.productTypeLabel === productType;
        const matchesStatus =
          !status ||
          (status === "archived" && product.isArchived && !product.isDeleted) ||
          (status === "deleted" && product.isDeleted) ||
          (status === `status:${product.status}` && !product.isArchived && !product.isDeleted);
        return matchesSearch && matchesCategory && matchesType && matchesStatus;
      }),
    [products, search, category, productType, status],
  );
  const pager = usePagedRows(filteredProducts);
  const categories = Array.from(
    new Set(products.map((product) => product.categoryName).filter((value): value is string => Boolean(value))),
  ).sort((a, b) => a.localeCompare(b, "fr"));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-56 flex-1 gap-1 text-sm font-medium">
          Rechercher un produit
          <input
            className="input input-bordered w-full"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              pager.setPage(1);
            }}
            placeholder="Nom, SKU ou slug"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Catégorie
          <select
            className="select select-bordered"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Toutes</option>
            {categories.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Type
          <select
            className="select select-bordered"
            value={productType}
            onChange={(event) => {
              setProductType(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Tous</option>
            {productTypeOptions.map((label) => <option key={label} value={label}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          État
          <select
            className="select select-bordered"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Tous</option>
            <option value="archived">Archivés</option>
            <option value="deleted">Supprimés</option>
            {statusOptions.map((value) => (
              <option key={value} value={`status:${value}`}>{value}</option>
            ))}
          </select>
        </label>
      </div>

      <TableRegion labelledBy={captionId}>
        <Table className="min-w-225">
          <TableCaption id={captionId}>Liste paginée des produits</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Produit</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Catégorie</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Variants</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Créé le</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pager.pageRows.map((product) => (
              <TableRow key={product.id}>
                <TableHead scope="row" className="text-foreground">{product.name}</TableHead>
                <TableCell>{product.sku}</TableCell>
                <TableCell>{product.categoryName ?? "—"}</TableCell>
                <TableCell>{product.productTypeLabel}</TableCell>
                <TableCell>{product.variantCount}</TableCell>
                <TableCell>{formatProductStatus(product)}</TableCell>
                <TableCell>{dateFormatter.format(product.createdAt)}</TableCell>
              </TableRow>
            ))}
            {pager.pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  Aucun produit ne correspond aux filtres.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableRegion>
      <PaginationControls
        page={pager.page}
        pageCount={pager.pageCount}
        pageSize={pager.pageSize}
        total={filteredProducts.length}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />
    </section>
  );
}

function VariantsPanel({ variants }: { variants: AdminVariantRow[] }) {
  const captionId = React.useId();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const filteredVariants = React.useMemo(
    () =>
      variants.filter((variant) => {
        const query = search.trim().toLocaleLowerCase("fr");
        const matchesSearch =
          !query ||
          variant.sku.toLocaleLowerCase("fr").includes(query) ||
          variant.productName.toLocaleLowerCase("fr").includes(query);
        const matchesStatus =
          !status || (status === "active" ? variant.isActive : !variant.isActive);
        return matchesSearch && matchesStatus;
      }),
    [variants, search, status],
  );
  const pager = usePagedRows(filteredVariants);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-56 flex-1 gap-1 text-sm font-medium">
          Rechercher un variant
          <input
            className="input input-bordered w-full"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              pager.setPage(1);
            }}
            placeholder="SKU ou nom du produit"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Statut
          <select
            className="select select-bordered"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Tous</option>
            <option value="active">Actifs</option>
            <option value="inactive">Inactifs</option>
          </select>
        </label>
      </div>
      <TableRegion labelledBy={captionId}>
        <Table className="min-w-170">
          <TableCaption id={captionId}>Liste paginée des variants</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>SKU</TableHead>
              <TableHead>Produit</TableHead>
              <TableHead>Prix offset</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Créé le</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pager.pageRows.map((variant) => (
              <TableRow key={variant.id}>
                <TableHead scope="row" className="text-foreground">{variant.sku}</TableHead>
                <TableCell>{variant.productName}</TableCell>
                <TableCell>{variant.priceOffset}</TableCell>
                <TableCell>{variant.isActive ? "Actif" : "Inactif"}</TableCell>
                <TableCell>{dateFormatter.format(variant.createdAt)}</TableCell>
              </TableRow>
            ))}
            {pager.pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Aucun variant ne correspond aux filtres.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableRegion>
      <PaginationControls
        page={pager.page}
        pageCount={pager.pageCount}
        pageSize={pager.pageSize}
        total={filteredVariants.length}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />
    </section>
  );
}

function CategoriesPanel({ categories }: { categories: AdminProductCategoryRow[] }) {
  const captionId = React.useId();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const filteredCategories = React.useMemo(
    () =>
      categories.filter((category) => {
        const query = search.trim().toLocaleLowerCase("fr");
        const matchesSearch =
          !query ||
          category.name.toLocaleLowerCase("fr").includes(query) ||
          category.slug.toLocaleLowerCase("fr").includes(query);
        const matchesStatus =
          !status ||
          (status === "active" && !category.isDeleted && category.isNavigable) ||
          (status === "hidden" && !category.isDeleted && !category.isNavigable) ||
          (status === "deleted" && category.isDeleted);
        return matchesSearch && matchesStatus;
      }),
    [categories, search, status],
  );
  const pager = usePagedRows(filteredCategories);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-56 flex-1 gap-1 text-sm font-medium">
          Rechercher une catégorie
          <input
            className="input input-bordered w-full"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              pager.setPage(1);
            }}
            placeholder="Nom ou slug"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Visibilité
          <select
            className="select select-bordered"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Toutes</option>
            <option value="active">Navigables</option>
            <option value="hidden">Masquées</option>
            <option value="deleted">Supprimées</option>
          </select>
        </label>
      </div>
      <TableRegion labelledBy={captionId}>
        <Table className="min-w-180">
          <TableCaption id={captionId}>Liste paginée des catégories</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Catégorie</TableHead>
              <TableHead>Catégorie parente</TableHead>
              <TableHead>Produits</TableHead>
              <TableHead>Catalogues</TableHead>
              <TableHead>Visibilité</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pager.pageRows.map((category) => (
              <TableRow key={category.id}>
                <TableHead scope="row" className="text-foreground">{category.name}</TableHead>
                <TableCell>{category.parentName ?? "—"}</TableCell>
                <TableCell>{category.productCount}</TableCell>
                <TableCell>{category.catalogCount}</TableCell>
                <TableCell>
                  {category.isDeleted ? "Supprimée" : category.isNavigable ? "Navigable" : "Masquée"}
                </TableCell>
              </TableRow>
            ))}
            {pager.pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Aucune catégorie ne correspond aux filtres.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableRegion>
      <PaginationControls
        page={pager.page}
        pageCount={pager.pageCount}
        pageSize={pager.pageSize}
        total={filteredCategories.length}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />
    </section>
  );
}

function CatalogsPanel({ catalogs }: { catalogs: AdminProductCatalogRow[] }) {
  const captionId = React.useId();
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [status, setStatus] = React.useState("");
  const filteredCatalogs = React.useMemo(
    () =>
      catalogs.filter((catalog) => {
        const query = search.trim().toLocaleLowerCase("fr");
        const matchesSearch =
          !query || catalog.name.toLocaleLowerCase("fr").includes(query);
        const matchesCategory = !category || catalog.categoryName === category;
        const matchesStatus =
          !status || (status === "active" ? catalog.isActive : !catalog.isActive);
        return matchesSearch && matchesCategory && matchesStatus;
      }),
    [catalogs, search, category, status],
  );
  const pager = usePagedRows(filteredCatalogs);
  const categoryNames = Array.from(
    new Set(catalogs.map((catalog) => catalog.categoryName).filter((value): value is string => Boolean(value))),
  ).sort((a, b) => a.localeCompare(b, "fr"));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-56 flex-1 gap-1 text-sm font-medium">
          Rechercher un catalogue
          <input
            className="input input-bordered w-full"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              pager.setPage(1);
            }}
            placeholder="Nom du catalogue"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Catégorie
          <select
            className="select select-bordered"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Toutes</option>
            {categoryNames.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Statut
          <select
            className="select select-bordered"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              pager.setPage(1);
            }}
          >
            <option value="">Tous</option>
            <option value="active">Actifs</option>
            <option value="inactive">Inactifs</option>
          </select>
        </label>
      </div>
      <TableRegion labelledBy={captionId}>
        <Table className="min-w-160">
          <TableCaption id={captionId}>Liste paginée des catalogues</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Catalogue</TableHead>
              <TableHead>Catégorie</TableHead>
              <TableHead>Produits</TableHead>
              <TableHead>Statut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pager.pageRows.map((catalog) => (
              <TableRow key={catalog.id}>
                <TableHead scope="row" className="text-foreground">{catalog.name}</TableHead>
                <TableCell>{catalog.categoryName ?? "—"}</TableCell>
                <TableCell>{catalog.productCount}</TableCell>
                <TableCell>{catalog.isActive ? "Actif" : "Inactif"}</TableCell>
              </TableRow>
            ))}
            {pager.pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  Aucun catalogue ne correspond aux filtres.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableRegion>
      <PaginationControls
        page={pager.page}
        pageCount={pager.pageCount}
        pageSize={pager.pageSize}
        total={filteredCatalogs.length}
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />
    </section>
  );
}

export function AdminDashboardProduct({
  products,
  variants,
  productTypes,
  categories,
  catalogs,
  variantTools,
}: AdminDashboardProductProps) {
  const activeProducts = products.filter(
    (product) => !product.isArchived && !product.isDeleted,
  ).length;
  const activeVariants = variants.filter((variant) => variant.isActive).length;
  const activeCategories = categories.filter((category) => !category.isDeleted).length;
  const activeCatalogs = catalogs.filter((catalog) => catalog.isActive).length;
  const latestProducts = products.slice(0, 5);
  const [activeTab, setActiveTab] = React.useState("overview");

  return (
    <main className="space-y-6 p-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mt-1 text-2xl font-bold text-emerald-500">
            Dashboard Produit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vue opérationnelle des produits, variants, catégories et catalogues.
          </p>
        </div>
        <Link
          className="bg-cyan-400 text-white shadow-sm transition-all duration-300 hover:bg-rose-500 active:scale-95"
          href="/roles/admin/admin-product/crud-product"
        >
          Créations des Produits
        </Link>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList label="Sections du dashboard Produit">
          <TabsTrigger value="overview">Vue détaillée</TabsTrigger>
          <TabsTrigger value="products">Produit</TabsTrigger>
          <TabsTrigger value="variants">Variant</TabsTrigger>
          <TabsTrigger value="categories">Catégorie</TabsTrigger>
          <TabsTrigger value="catalogs">Catalogue</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <section aria-labelledby="product-kpis-title" className="space-y-4">
            <h2 id="product-kpis-title" className="text-lg font-semibold">Indicateurs clés</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Produits hors archive", value: activeProducts, total: products.length },
                { label: "Variants actifs", value: activeVariants, total: variants.length },
                { label: "Catégories", value: activeCategories, total: categories.length },
                { label: "Catalogues actifs", value: activeCatalogs, total: catalogs.length },
              ].map((kpi) => (
                <article key={kpi.label} className="rounded-lg border bg-card p-4">
                  <p className="text-sm text-muted-foreground">{kpi.label}</p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums">{kpi.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">sur {kpi.total} au total</p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="recent-products-title" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="recent-products-title" className="text-lg font-semibold">Produits récemment créés</h2>
              <button
                type="button"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => setActiveTab("products")}
              >
                Voir la liste complète
              </button>
            </div>
            <TableRegion>
              <Table className="min-w-160">
                <TableCaption>Les cinq produits les plus récents</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produit</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead>Variants</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Créé le</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {latestProducts.map((product) => (
                    <TableRow key={product.id}>
                      <TableHead scope="row" className="text-foreground">{product.name}</TableHead>
                      <TableCell>{product.sku}</TableCell>
                      <TableCell>{product.categoryName ?? "—"}</TableCell>
                      <TableCell>{product.variantCount}</TableCell>
                      <TableCell>{formatProductStatus(product)}</TableCell>
                      <TableCell>{dateFormatter.format(product.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                  {latestProducts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        Aucun produit à afficher.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableRegion>
          </section>
        </TabsContent>

        <TabsContent value="products">
          <ProductsPanel products={products} productTypes={productTypes} />
        </TabsContent>

        <TabsContent value="variants">
          <VariantsPanel variants={variants} />
          {variantTools}
        </TabsContent>

        <TabsContent value="categories">
          <CategoriesPanel categories={categories} />
        </TabsContent>

        <TabsContent value="catalogs">
          <CatalogsPanel catalogs={catalogs} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
