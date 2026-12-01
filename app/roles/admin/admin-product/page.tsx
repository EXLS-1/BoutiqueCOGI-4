// app/roles/admin/admin-product/page.tsx
// Gestion produit et variantes pour SUPER_ADMIN et ADMIN

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AdminProductCrud } from "@/components/admin/admin-product/admin-product-crud";
import { AdminProductCatalog } from "@/components/admin/admin-product/admin-product-catalog";
import { AdminProductCategory } from "@/components/admin/admin-product/admin-product-category";
import { AdminProductProductPrice } from "@/components/admin/admin-product/admin-product-productprice";
import { AdminProductVariantStock } from "@/components/admin/admin-product/admin-product-variantstock";
import { requireAdminRoleActor } from "@/lib/rbac/server-auth";
import { db } from "@/prisma/db";

export default async function ProductPage() {
  // Vérification d'autorisation : seuls SUPER_ADMIN et ADMIN
  const actor = await requireAdminRoleActor();

  // Chargement des données depuis Prisma (source unique de vérité)
  const products = await db.orm.public.Product.findMany({
    include: {
      category: true,
      variants: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const productVariants = await db.orm.public.ProductVariant.findMany({
    include: { product: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="p-4">
      <h1 className="mb-4 text-2xl font-bold">Gestion des produits</h1>

      <Tabs defaultValue="crud">
        <TabsList>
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
            products={products}
            productVariants={productVariants}
          />
        </TabsContent>

        <TabsContent value="category">
          <AdminProductCategory />
        </TabsContent>

        <TabsContent value="product-price">
          <AdminProductProductPrice variantId="" />
        </TabsContent>

        <TabsContent value="variant-stock">
          <AdminProductVariantStock variantId="" />
        </TabsContent>
      </Tabs>
    </div>
  );
}