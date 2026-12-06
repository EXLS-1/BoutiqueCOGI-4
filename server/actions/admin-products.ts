"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { actionRequirePermission } from "@/lib/auth/server";
import { db } from "@/prisma/db";

const productVariantSchema = z.object({
  productId: z.string().uuid("Identifiant de produit invalide."),
  sku: z.string().trim().min(1, "Le SKU est requis.").max(100),
  attributes: z.string().trim().min(1, "Les attributs sont requis."),
  priceOffset: z
    .string()
    .regex(/^-?\d+$/, "Le prix offset doit être un entier.")
    .transform(Number),
});

export async function createProductVariantAction(formData: FormData): Promise<never> {
  const parsed = productVariantSchema.parse({
    productId: formData.get("productId"),
    sku: formData.get("sku"),
    attributes: formData.get("attributes"),
    priceOffset: formData.get("priceOffset"),
  });

  let attributesJson: unknown;
  try {
    attributesJson = JSON.parse(parsed.attributes);
  } catch {
    throw new Error("Les attributs doivent être un objet JSON valide.");
  }

  const attributes = z.record(z.string(), z.json()).parse(attributesJson);

  await actionRequirePermission("products:manage_variants", async () => {
    const product = await db.orm.public.Product.where({
      id: parsed.productId,
    }).first();

    if (!product || product.isdeleted || product.isArchived) {
      throw new Error("Le produit sélectionné est introuvable ou archivé.");
    }

    await db.orm.public.ProductVariant.create({
      productId: parsed.productId,
      sku: parsed.sku,
      attributes,
      priceOffset: parsed.priceOffset,
    });
  });

  revalidatePath("/roles/admin/admin-product");
  redirect("/roles/admin/admin-product?variantCreated=1");
}
