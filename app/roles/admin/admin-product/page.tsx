// app/roles/admin/admin-product/page.tsx
// Gestion produit et variantes pour SUPER_ADMIN et ADMIN

import { Suspense } from "react";
import {
  type AdminProductRow,
  type AdminVariantRow,
  type ProductTypeOption,
} from "@/components/admin/admin-product/admin-product-crud";
import {
  AdminDashboardProduct,
  type AdminProductCatalogRow,
  type AdminProductCategoryRow,
} from "@/components/admin/admin-product/admin-product-dashboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminProductProductPrice } from "@/components/admin/admin-product/admin-product-productprice";
import { AdminProductVariantStock } from "@/components/admin/admin-product/admin-product-variantstock";
import { requireAdminRoleActor } from "@/lib/rbac/server-auth";
import { db } from "@/prisma/db";

export default function ProductPage() {
  return (
    <Suspense fallback={<ProductPageFallback />}>
      <ProductPageContent />
    </Suspense>
  );
}

function ProductPageFallback() {
  return (
    <div
      className="space-y-4 p-4"
      aria-busy="true"
      aria-label="Chargement de la gestion des produits"
    >
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="h-10 animate-pulse rounded bg-muted" />
      <div className="h-72 animate-pulse rounded bg-muted" />
    </div>
  );
}

async function ProductPageContent() {
  // Vérification d'autorisation : seuls SUPER_ADMIN et ADMIN
  await requireAdminRoleActor();

  // Chargement des données depuis Prisma (source unique de vérité)
  const [productsData, variantsData, productTypesData, categoriesData, catalogsData] = await Promise.all([
    db.orm.public.Product
      .include("category")
      .include("productType")
      .include("variants")
      .orderBy((product) => product.createdAt.desc())
      .all(),
    db.orm.public.ProductVariant
      .include("product")
      .orderBy((variant) => variant.createdAt.desc())
      .all(),
    db.orm.public.ProductTypeConfig
      .where({ isActive: true })
      .orderBy((productType) => productType.label.asc())
      .all(),
    db.orm.public.Category
      .include("parent")
      .include("products")
      .include("catalogs")
      .orderBy((category) => category.name.asc())
      .all(),
    db.orm.public.Catalog
      .include("category")
      .include("products")
      .orderBy((catalog) => catalog.name.asc())
      .all(),
  ]);

  const products: AdminProductRow[] = productsData.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    slug: product.slug,
    categoryName: product.category?.name ?? null,
    productTypeLabel: product.productType.label,
    variantCount: product.variants.length,
    status: product.status,
    createdAt: product.createdAt,
    isArchived: product.isArchived,
    isDeleted: product.isdeleted,
  }));
  const variants: AdminVariantRow[] = variantsData.map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    productName: variant.product.name,
    priceOffset: variant.priceOffset,
    isActive: variant.isActive,
    createdAt: variant.createdAt,
  }));
  const productTypes: ProductTypeOption[] = productTypesData.map((productType) => ({
    id: productType.id,
    label: productType.label,
  }));
  const categories: AdminProductCategoryRow[] = categoriesData.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    parentName: category.parent?.name ?? null,
    productCount: category.products.length,
    catalogCount: category.catalogs.length,
    isNavigable: category.isNavigable,
    isDeleted: category.deletedAt !== null,
  }));
  const catalogs: AdminProductCatalogRow[] = catalogsData.map((catalog) => ({
    id: catalog.id,
    name: catalog.name,
    categoryName: catalog.category?.name ?? null,
    productCount: catalog.products.length,
    isActive: catalog.isActive,
  }));

  return (
    <AdminDashboardProduct
      products={products}
      variants={variants}
      productTypes={productTypes}
      categories={categories}
      catalogs={catalogs}
      variantTools={
        <Tabs defaultValue="product-price">
          <TabsList label="Outils de gestion des variants">
            <TabsTrigger value="product-price">Prix</TabsTrigger>
            <TabsTrigger value="variant-stock">Stock</TabsTrigger>
          </TabsList>
          <TabsContent value="product-price">
            <AdminProductProductPrice />
          </TabsContent>
          <TabsContent value="variant-stock">
            <AdminProductVariantStock />
          </TabsContent>
        </Tabs>
      }
    />
  );
}