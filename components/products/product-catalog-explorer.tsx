"use client";

import { useProductCatalog } from "@/hooks/products/use-product-catalog";
import type { PublicProductCatalog } from "@/lib/products/types";
import { ProductCard } from "@/components/products/product-card";

export function ProductCatalogExplorer({
  catalog,
}: {
  catalog: PublicProductCatalog;
}) {
  const filters = useProductCatalog(catalog);

  return (
    <section aria-labelledby="product-list-title" className="space-y-6">
      <search
        aria-label="Rechercher et filtrer les produits"
        className="grid gap-4 rounded-2xl border border-border bg-card p-4 md:grid-cols-3"
      >
        <div className="space-y-1">
          <label htmlFor="product-search" className="text-sm font-medium">
            Rechercher
          </label>
          <input
            id="product-search"
            type="search"
            value={filters.query}
            onChange={(event) => filters.setQuery(event.currentTarget.value)}
            placeholder="Nom, description ou SKU"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="product-category" className="text-sm font-medium">
            Catégorie
          </label>
          <select
            id="product-category"
            value={filters.categoryId}
            onChange={(event) => filters.setCategoryId(event.currentTarget.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Toutes les catégories</option>
            {catalog.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="product-catalog" className="text-sm font-medium">
            Catalogue
          </label>
          <select
            id="product-catalog"
            value={filters.catalogId}
            onChange={(event) => filters.setCatalogId(event.currentTarget.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Tous les catalogues</option>
            {catalog.catalogs.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </div>
      </search>

      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="product-list-title" className="text-xl font-semibold">
            Produits publiés
          </h2>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {filters.products.length} produit
            {filters.products.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {filters.products.length ? (
        <ul className="grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filters.products.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
          Aucun produit ne correspond à ces filtres.
        </p>
      )}
    </section>
  );
}
