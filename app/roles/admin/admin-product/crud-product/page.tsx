// app/roles/admin/admin-product/page.tsx

// Gestion produit et variantes pour SUPER_ADMIN et ADMIN

import { Suspense } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AdminProductCrud } from "@/components/admin/admin-product/admin-product-crud";
import {
  AdminProduct,
  type AdminProductRow,
} from "@/components/admin/admin-product/admin-product";
import {
  AdminProductVariant,
  type AdminVariantRow,
} from "@/components/admin/admin-product/admin-product-variant";
import { AdminProductCatalog } from "@/components/admin/admin-product/admin-product-catalog";
import { AdminProductCategory } from "@/components/admin/admin-product/admin-product-category";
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
  const [productsData, variantsData, productTypesData] = await Promise.all([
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
  const productTypes = productTypesData.map((productType) => ({
    id: productType.id,
    label: productType.label,
  }));

  return (
    <div className="p-4">
      <h2 className="mb-4 text-2xl font-bold text-emerald-400">CREATION DES PRODUITS</h2>

      <Tabs defaultValue="crud">
        <TabsList label="Gestion des produits">
          <TabsTrigger value="crud">CRUD</TabsTrigger>
          <TabsTrigger value="Product">Produit</TabsTrigger>
          <TabsTrigger value="Variant">Variant</TabsTrigger>
          <TabsTrigger value="catalog">Catalogue</TabsTrigger>
          <TabsTrigger value="category">Catégories</TabsTrigger>
          <TabsTrigger value="product-price">Prix</TabsTrigger>
          <TabsTrigger value="variant-stock">Stock Variant</TabsTrigger>
        </TabsList>

        <TabsContent value="crud">
          <AdminProductCrud
            products={products}
            variants={variants}
            productTypes={productTypes}
          />
        </TabsContent>
        
         <TabsContent value="Product">
          <AdminProduct
            products={products}
            productTypes={productTypes}
          />
        </TabsContent>

         <TabsContent value="Variant">
          <AdminProductVariant
            variants={variants}
            products={products}
          />
        </TabsContent>

        <TabsContent value="catalog">
          <AdminProductCatalog
            productVariants={variantsData}
          />
        </TabsContent>

        <TabsContent value="category">
          <AdminProductCategory />
        </TabsContent>

        <TabsContent value="product-price">
          <AdminProductProductPrice />
        </TabsContent>

        <TabsContent value="variant-stock">
          <AdminProductVariantStock />
        </TabsContent>
      </Tabs>
    </div>
  );
}