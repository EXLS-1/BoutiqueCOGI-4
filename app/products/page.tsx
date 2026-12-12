import type { Metadata } from "next";
import { connection } from "next/server";
import { ProductCatalogExplorer } from "@/components/products/product-catalog-explorer";
import { ProductPublicationQueue } from "@/components/products/product-publication-queue";
import { resolveAuthContext } from "@/lib/auth/server";
import { getPublicProductCatalog, getProductPublicationQueue } from "@/server/service/products-service";

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: "Nos produits | Boutique COGI",
  description: "Parcourez les produits publiés, leurs catégories et leurs variantes.",
};

export default async function ProductsPage() {
  await connection();
  const [catalog, authContext] = await Promise.all([
    getPublicProductCatalog(),
    resolveAuthContext(),
  ]);
  const canReviewPublication = Boolean(
    authContext?.permissions.has("products:read_all") &&
      authContext.permissions.has("products:publish"),
  );
  const canApprovePublication = Boolean(
    canReviewPublication && authContext && authContext.level <= 2,
  );
  const publicationQueue = canReviewPublication
    ? await getProductPublicationQueue()
    : [];

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Boutique COGI
        </p>
        <h1 className="text-4xl font-bold tracking-tight">Le catalogue</h1>
        <p className="max-w-2xl text-muted-foreground">
          Retrouvez nos produits par catégorie et catalogue, puis choisissez la
          variante qui vous convient.
        </p>
      </header>

      {canReviewPublication && (
        <ProductPublicationQueue
          products={publicationQueue}
          canApprove={canApprovePublication}
        />
      )}
      <ProductCatalogExplorer catalog={catalog} />
    </main>
  );
}
