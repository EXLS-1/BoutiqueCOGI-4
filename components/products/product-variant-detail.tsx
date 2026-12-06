import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { PublicProductVariantDetail } from "@/lib/products/types";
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

export function ProductVariantDetail({
  detail,
}: {
  detail: PublicProductVariantDetail;
}) {
  const { product, selectedVariantId } = detail;
  const selectedVariant = product.variants.find(
    (variant) => variant.id === selectedVariantId,
  );

  if (!selectedVariant) return null;
  const isVariantAvailable = selectedVariant.isAvailable;

  return (
    <article className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
            priority
            unoptimized
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            Image à venir
          </div>
        )}
      </div>

      <div className="space-y-6">
        <nav aria-label="Fil d’Ariane" className="text-sm text-muted-foreground">
          <Link href="/products" className="underline underline-offset-4">
            Produits
          </Link>
          {product.category && (
            <>
              <span aria-hidden="true"> / </span>
              <span>{product.category.name}</span>
            </>
          )}
        </nav>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant={isVariantAvailable ? "success" : "outline"}>
              {isVariantAvailable ? "Disponible" : "Épuisé"}
            </Badge>
            {product.catalogs.map((catalog) => (
              <Badge key={catalog.id} variant="secondary">
                {catalog.name}
              </Badge>
            ))}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
          <p className="text-2xl font-semibold">
            {product.price === null && product.priceOptions.length > 0
              ? "Prix selon la région"
              : formatPrice(product.price, product.currency)}
          </p>
          {product.priceOptions.some(
            (price) => price.country !== null || price.region !== null,
          ) && (
            <ul aria-label="Prix selon le marché" className="space-y-1 text-sm">
              {product.priceOptions
                .filter(
                  (price) => price.country !== null || price.region !== null,
                )
                .map((price) => (
                  <li key={`${price.currency}:${price.country}:${price.region}`}>
                    {[price.country, price.region].filter(Boolean).join(" / ")}:{" "}
                    {formatPrice(price.amount, price.currency)}
                  </li>
                ))}
            </ul>
          )}
          <p className="whitespace-pre-line text-muted-foreground">
            {product.description}
          </p>
        </div>

        <section aria-labelledby="variant-title" className="space-y-3">
          <h2 id="variant-title" className="text-lg font-semibold">
            Choisir une variante
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {product.variants.map((variant) => {
              const isSelected = variant.id === selectedVariant.id;
              const attributes = Object.entries(variant.attributes);
              return (
                <li key={variant.id}>
                  <Link
                    href={`/products/${variant.id}`}
                    aria-current={isSelected ? "page" : undefined}
                    className={`block rounded-xl border p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? "border-primary bg-accent"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    <span className="block font-medium">
                      {attributes.length
                        ? attributes.map(([key, value]) => `${key}: ${value}`).join(" · ")
                        : variant.sku}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      SKU {variant.sku} ·{" "}
                      {variant.availableQuantity > 0
                        ? `${variant.availableQuantity} en stock`
                        : variant.isAvailable
                          ? "Disponible"
                          : "Rupture de stock"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </article>
  );
}
