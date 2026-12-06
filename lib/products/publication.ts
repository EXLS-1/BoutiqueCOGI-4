import type { CurrencyCode } from "@/lib/utils/currency";

export interface ProductPublicationReadiness {
  status: string;
  name: string;
  description: string;
  activeVariantCount: number;
  hasCurrentPrice: boolean;
}

export function getPublicationBlocker(
  product: ProductPublicationReadiness,
): string | null {
  if (product.status === "ARCHIVED" || product.status === "DISCONTINUED") {
    return "Un produit archivé ou arrêté ne peut pas être publié.";
  }
  if (!product.name.trim() || !product.description.trim()) {
    return "Le nom et la description du produit sont requis.";
  }
  if (product.activeVariantCount === 0) {
    return "Ajoutez au moins une variante active avant de publier.";
  }
  if (!product.hasCurrentPrice) {
    return "Ajoutez un prix actuellement valide avant de publier.";
  }
  return null;
}

export function isPublicProduct(product: {
  status: string;
  isActive: boolean;
  isArchived: boolean;
  isdeleted: boolean;
}): boolean {
  return (
    product.status === "PUBLISHED" &&
    product.isActive &&
    !product.isArchived &&
    !product.isdeleted
  );
}

export function getAvailableQuantity(
  stocks: Array<{ quantity: number; reserved: number }>,
): number {
  return stocks.reduce(
    (total, stock) => total + Math.max(0, stock.quantity - stock.reserved),
    0,
  );
}

export function isCurrentProductPrice(
  price: {
    currency: CurrencyCode;
    amount: unknown;
    country: string | null;
    region: string | null;
    startsAt: Date | null;
    endsAt: Date | null;
  },
  currency: CurrencyCode,
  now: Date,
): boolean {
  const amount = Number(price.amount);
  return (
    price.currency === currency &&
    Number.isFinite(amount) &&
    amount >= 0 &&
    (!price.startsAt || price.startsAt <= now) &&
    (!price.endsAt || price.endsAt > now)
  );
}
