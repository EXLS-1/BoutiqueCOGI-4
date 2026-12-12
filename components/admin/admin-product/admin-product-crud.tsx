// components/admin/admin-product/admin-product-crud.tsx
// Main container component that holds the Tabs and uses AdminProduct and AdminProductVariant

"use client";

import * as React from "react";
import { AdminProduct } from "./admin-product";
import { AdminProductVariant } from "./admin-product-variant";

export interface AdminProductRow {
  id: string;
  name: string;
  sku: string;
  slug: string;
  categoryName: string | null;
  productTypeLabel: string;
  variantCount: number;
  status: string;
  createdAt: Date;
  isArchived: boolean;
  isDeleted: boolean;
}

export interface AdminVariantRow {
  id: string;
  sku: string;
  productName: string;
  priceOffset: number;
  isActive: boolean;
  createdAt: Date;
}

export interface ProductTypeOption {
  id: string;
  label: string;
}

export function AdminProductCrud({
  products,
  variants,
  productTypes,
}: {
  products: AdminProductRow[];
  variants: AdminVariantRow[];
  productTypes: ProductTypeOption[];
}) {
  return (
    <div className="space-y-4">
      <AdminProduct products={products} productTypes={productTypes} />
      <AdminProductVariant variants={variants} products={products} />
    </div>
  );
}
