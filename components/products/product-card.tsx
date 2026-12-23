// components/products/product-card.tsx

import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { PublicProduct } from "@/lib/products/types";
import type { CurrencyCode } from "@/lib/utils/currency";

function formatPrice(price: number | null, currency: CurrencyCode): string {
  if (price === null) return "Prix sur demande";
  try {
    return new Intl.NumberFormat("fr-CD", {
      style: "currency",
      currency,
    }).format(price);
  } catch {
    return `${price.toLocaleString("fr-CD")} ${currency}`;
  }
}

export function ProductCard({ product }: { product: PublicProduct }) {
  const firstVariant = product.variants[0];

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <Link
        href={firstVariant ? `/products/${firstVariant.id}` : "/products"}
        className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Voir ${product.name}`}
      >
        <div className="relative aspect-[4/3] bg-muted">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              unoptimized
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Image COGI
            </div>
          )}
        </div>
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {product.category && (
              <Badge variant="secondary">{product.category.name}</Badge>
            )}
            <Badge variant={product.isAvailable ? "default" : "outline"}>
              {product.isAvailable ? "Disponible" : "Épuisé"}
            </Badge>
          </div>
          <div>
            <h2 className="line-clamp-1 text-lg font-semibold group-hover:underline">
              {product.name}
            </h2>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
              {product.description}
            </p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">
              {product.price === null && product.priceOptions.length > 0
                ? "Prix selon la région"
                : formatPrice(product.price, product.currency)}
            </p>
            <span className="text-sm text-muted-foreground">
              {product.variants.length} variante
              {product.variants.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
