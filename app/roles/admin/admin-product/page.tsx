// app/roles/admin/admin-product/page.tsx
// Gestion produit et variantes pour SUPER_ADMIN et ADMIN

import { Suspense } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AdminProductCrud } from "@/components/admin/admin-product/admin-product-crud";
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
  const productVariants = await db.orm.public.ProductVariant
    .include("product")
    .orderBy((variant) => variant.createdAt.desc())
    .all();

  return (
    <div className="p-4">
      <h1 className="mb-4 text-2xl font-bold">Gestion des produits</h1>

      <Tabs defaultValue="crud">
        <TabsList label="Gestion des produits">
          <TabsTrigger value="crud">CRUD Produit</TabsTrigger>
          <TabsTrigger value="catalog">Catalogue</TabsTrigger>
          <TabsTrigger value="category">Catégories</TabsTrigger>
          <TabsTrigger value="product-price">Prix</TabsTrigger>
          <TabsTrigger value="variant-stock">Stock Variant</TabsTrigger>
        </TabsList>

        <TabsContent value="crud">
          <AdminProductCrud />
        </TabsContent>

        <TabsContent value="catalog">
          <AdminProductCatalog
            productVariants={productVariants}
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