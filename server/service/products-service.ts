import "server-only";

import { db } from "@/prisma/db";
import type { CurrencyCode } from "@/lib/utils/currency";
import {
  getAvailableQuantity,
  isCurrentProductPrice,
  isPublicProduct,
} from "@/lib/products/publication";
import type {
  ProductCatalogOption,
  ProductCategoryOption,
  PublicProduct,
  PublicProductCatalog,
  PublicProductPrice,
  PublicProductVariantDetail,
  PublicationQueueItem,
} from "@/lib/products/types";

function toAttributes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, attribute]) =>
        ["string", "number", "boolean"].includes(typeof attribute),
      )
      .map(([key, attribute]) => [key, String(attribute)]),
  );
}

function getCurrentPrices(
  prices: Array<{
    currency: CurrencyCode;
    amount: unknown;
    country: string | null;
    region: string | null;
    startsAt: Date | null;
    endsAt: Date | null;
  }>,
  currency: CurrencyCode,
  now: Date,
): PublicProductPrice[] {
  const currentByMarket = new Map<string, PublicProductPrice>();
  const currentPrices = prices
    .filter((candidate) => isCurrentProductPrice(candidate, currency, now))
    .sort(
      (a, b) =>
        (b.startsAt?.getTime() ?? 0) - (a.startsAt?.getTime() ?? 0) ||
        (a.country ?? "").localeCompare(b.country ?? "") ||
        (a.region ?? "").localeCompare(b.region ?? ""),
    );

  for (const price of currentPrices) {
    const market = JSON.stringify([price.country, price.region]);
    if (currentByMarket.has(market)) continue;
    currentByMarket.set(market, {
      currency: price.currency,
      amount: Number(price.amount),
      country: price.country,
      region: price.region,
    });
  }

  return [...currentByMarket.values()];
}

function getCurrentPrice(priceOptions: PublicProductPrice[]): number | null {
  return (
    priceOptions.find((price) => price.country === null && price.region === null)
      ?.amount ?? null
  );
}

export async function getPublicProductCatalog(): Promise<PublicProductCatalog> {
  const rows = await db.orm.public.Product.where({
      status: "PUBLISHED",
      isActive: true,
      isArchived: false,
      isdeleted: false,
    })
    .include("category")
    .include("variants", (variants) =>
      variants
        .where((variant) => variant.isActive.eq(true))
        .include("variantStocks"),
    )
    .include("catalogs", (catalogs) =>
      catalogs
        .where((catalog) => catalog.isActive.eq(true))
        .include("catalog"),
    )
    .include("availabilityProjection")
    .include("productImages", (images) =>
      images.orderBy((image) => image.position.asc()),
    )
    .orderBy((product) => product.createdAt.desc())
    .limit(100)
    .all();

  const products = rows.filter(
    (product) => isPublicProduct(product) && product.variants.length > 0,
  );
  const ids = products.map((product) => product.id);
  const prices = ids.length
    ? await db.orm.public.ProductPrice
        .where((price) => price.productId.in(ids))
        .all()
    : [];
  const now = new Date();
  const pricesByProduct = new Map<string, typeof prices>();
  for (const price of prices) {
    const list = pricesByProduct.get(price.productId) ?? [];
    list.push(price);
    pricesByProduct.set(price.productId, list);
  }

  const categoryMap = new Map<string, ProductCategoryOption>();
  const catalogMap = new Map<string, ProductCatalogOption>();
  const publicProducts: PublicProduct[] = products.map((product) => {
    const category =
      product.category &&
      product.category.isNavigable &&
      !product.category.deletedAt
        ? {
            id: product.category.id,
            name: product.category.name,
            slug: product.category.slug,
          }
        : null;

    if (category) categoryMap.set(category.id, category);

    const catalogs = product.catalogs
      .filter((entry) => entry.catalog?.isActive)
      .map((entry) => ({
        id: entry.catalog.id,
        name: entry.catalog.name,
      }));
    for (const catalog of catalogs) catalogMap.set(catalog.id, catalog);

    const variants = product.variants.map((variant) => {
      const availableQuantity = getAvailableQuantity(variant.variantStocks);
      return {
        id: variant.id,
        sku: variant.sku,
        attributes: toAttributes(variant.attributes),
        priceOffset: variant.priceOffset,
        availableQuantity,
        isAvailable:
          availableQuantity > 0 ||
          (variant.variantStocks.length === 0 &&
            (product.availabilityProjection?.isAvailable ?? false)),
      };
    });
    const availableByStock = variants.some(
      (variant) => variant.availableQuantity > 0,
    );
    const priceOptions = getCurrentPrices(
      pricesByProduct.get(product.id) ?? [],
      product.currency,
      now,
    );

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      currency: product.currency,
      image: product.images[0] ?? product.productImages[0]?.url ?? null,
      category,
      catalogs,
      variants,
      price: getCurrentPrice(priceOptions),
      priceOptions,
      isAvailable:
        product.availabilityProjection?.isAvailable ?? availableByStock,
    };
  });

  return {
    products: publicProducts,
    categories: [...categoryMap.values()].sort((a, b) =>
      a.name.localeCompare(b.name, "fr"),
    ),
    catalogs: [...catalogMap.values()].sort((a, b) =>
      a.name.localeCompare(b.name, "fr"),
    ),
  };
}

export async function getPublicProductVariant(
  variantId: string,
): Promise<PublicProductVariantDetail | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(variantId)) {
    return null;
  }

  const selectedVariant = await db.orm.public.ProductVariant
    .where((variant) => variant.id.eq(variantId))
    .where((variant) => variant.isActive.eq(true))
    .first();
  if (!selectedVariant) return null;

  const product = await db.orm.public.Product.where({
      id: selectedVariant.productId,
      status: "PUBLISHED",
      isActive: true,
      isArchived: false,
      isdeleted: false,
    })
    .include("category")
    .include("variants", (variants) =>
      variants
        .where((variant) => variant.isActive.eq(true))
        .include("variantStocks"),
    )
    .include("catalogs", (catalogs) =>
      catalogs
        .where((catalog) => catalog.isActive.eq(true))
        .include("catalog"),
    )
    .include("availabilityProjection")
    .include("productImages", (images) =>
      images.orderBy((image) => image.position.asc()),
    )
    .first();
  if (!product || !isPublicProduct(product)) return null;

  const productPrices = await db.orm.public.ProductPrice
    .where({ productId: product.id })
    .all();
  const now = new Date();
  const priceOptions = getCurrentPrices(
    productPrices,
    product.currency,
    now,
  );
  const category =
    product.category &&
    product.category.isNavigable &&
    !product.category.deletedAt
      ? {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
        }
      : null;
  const catalogs: ProductCatalogOption[] = product.catalogs
    .filter((entry) => entry.catalog?.isActive)
    .map((entry) => ({
      id: entry.catalog.id,
      name: entry.catalog.name,
    }));
  const mappedVariants = product.variants.map((variant) => {
    const availableQuantity = getAvailableQuantity(variant.variantStocks);
    return {
      id: variant.id,
      sku: variant.sku,
      attributes: toAttributes(variant.attributes),
      priceOffset: variant.priceOffset,
      availableQuantity,
      isAvailable:
        availableQuantity > 0 ||
        (variant.variantStocks.length === 0 &&
          (product.availabilityProjection?.isAvailable ?? false)),
    };
  });
  const publicProduct: PublicProduct = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    currency: product.currency,
    image: product.images[0] ?? product.productImages[0]?.url ?? null,
    category,
    catalogs,
    variants: mappedVariants,
    price: getCurrentPrice(priceOptions),
    priceOptions,
    isAvailable:
      product.availabilityProjection?.isAvailable ??
      mappedVariants.some((variant) => variant.availableQuantity > 0),
  };

  return {
    product: publicProduct,
    selectedVariantId: selectedVariant.id,
  };
}

export async function getProductPublicationQueue(): Promise<
  PublicationQueueItem[]
> {
  const products = await db.orm.public.Product.where(
    (product) =>
      product.status.in(["DRAFT", "PENDING", "SCHEDULED"]),
  )
    .where({ isdeleted: false, isArchived: false })
    .include("category")
    .include("variants", (variants) =>
      variants.where((variant) => variant.isActive.eq(true)),
    )
    .include("productType")
    .orderBy((product) => product.updatedAt.desc())
    .limit(100)
    .all();

  return products.map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      status: product.status,
      categoryName: product.category?.name ?? null,
      activeVariantCount: product.variants.length,
      requiresApproval: product.productType.requiresApproval,
    }));
}
