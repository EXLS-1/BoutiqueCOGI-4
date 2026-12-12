// app/products/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProductVariantDetail } from "@/components/products/product-variant-detail";
import { getPublicProductVariant } from "@/server/service/products-service";

interface ProductVariantPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ProductVariantPageProps): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const detail = await getPublicProductVariant(id);

  return detail
    ? {
        title: `${detail.product.name} | Boutique COGI`,
        description: detail.product.description,
      }
    : { title: "Produit introuvable | Boutique COGI" };
}

export default async function ProductVariantPage({
  params,
}: ProductVariantPageProps) {
  await connection();
  const { id } = await params;
  const detail = await getPublicProductVariant(id);
  if (!detail) notFound();

  return (
    <main className="px-4 py-10 sm:px-6 lg:px-8">
      <ProductVariantDetail detail={detail} />
    </main>
  );
}
