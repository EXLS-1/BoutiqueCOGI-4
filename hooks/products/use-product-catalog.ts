"use client";

import { useMemo, useState } from "react";
import type { PublicProduct, PublicProductCatalog } from "@/lib/products/types";

export function useProductCatalog(catalog: PublicProductCatalog): {
  products: PublicProduct[];
  query: string;
  categoryId: string;
  catalogId: string;
  setQuery: (value: string) => void;
  setCategoryId: (value: string) => void;
  setCatalogId: (value: string) => void;
} {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [catalogId, setCatalogId] = useState("");

  const products = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    return catalog.products.filter((product) => {
      const matchesQuery =
        !normalizedQuery ||
        `${product.name} ${product.description} ${product.variants
          .map((variant) => variant.sku)
          .join(" ")}`
          .toLocaleLowerCase("fr")
          .includes(normalizedQuery);
      const matchesCategory =
        !categoryId || product.category?.id === categoryId;
      const matchesCatalog =
        !catalogId ||
        product.catalogs.some((entry) => entry.id === catalogId);

      return matchesQuery && matchesCategory && matchesCatalog;
    });
  }, [catalog.products, catalogId, categoryId, query]);

  return {
    products,
    query,
    categoryId,
    catalogId,
    setQuery,
    setCategoryId,
    setCatalogId,
  };
}
