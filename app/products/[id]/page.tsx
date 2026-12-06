import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductVariantDetail } from "@/components/products/product-variant-detail";
import { getPublicProductVariant } from "@/server/service/products";

export const dynamic = "force-dynamic";

interface ProductVariantPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ProductVariantPageProps): Promise<Metadata> {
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
  const { id } = await params;
  const detail = await getPublicProductVariant(id);
  if (!detail) notFound();

  return (
    <main className="px-4 py-10 sm:px-6 lg:px-8">
      <ProductVariantDetail detail={detail} />
    </main>
  );
}
