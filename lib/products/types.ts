import type { CurrencyCode } from "@/lib/utils/currency";

export interface ProductCatalogOption {
  id: string;
  name: string;
}

export interface ProductCategoryOption {
  id: string;
  name: string;
  slug: string;
}

export interface PublicProductVariant {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  priceOffset: number;
  availableQuantity: number;
  isAvailable: boolean;
}

export interface PublicProductPrice {
  currency: CurrencyCode;
  amount: number;
  country: string | null;
  region: string | null;
}

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  currency: CurrencyCode;
  image: string | null;
  category: ProductCategoryOption | null;
  catalogs: ProductCatalogOption[];
  variants: PublicProductVariant[];
  price: number | null;
  priceOptions: PublicProductPrice[];
  isAvailable: boolean;
}

export interface PublicProductCatalog {
  products: PublicProduct[];
  categories: ProductCategoryOption[];
  catalogs: ProductCatalogOption[];
}

export interface PublicationQueueItem {
  id: string;
  name: string;
  sku: string;
  status: string;
  categoryName: string | null;
  activeVariantCount: number;
  requiresApproval: boolean;
}

export interface PublicProductVariantDetail {
  product: PublicProduct;
  selectedVariantId: string;
}
