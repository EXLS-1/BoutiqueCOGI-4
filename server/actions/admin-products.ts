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

const productSchema = z.object({
  name: z.string().trim().min(1, "Le nom du produit est requis.").max(200),
  sku: z.string().trim().min(1, "Le SKU est requis.").max(100),
  slug: z
    .string()
    .trim()
    .min(1, "Le slug est requis.")
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Le slug doit être en minuscules et séparé par des tirets."),
  description: z.string().trim().min(1, "La description est requise."),
  productTypeId: z.string().min(1, "Le type de produit est requis."),
});

export async function createProductAction(formData: FormData): Promise<never> {
  const parsed = productSchema.parse({
    name: formData.get("name"),
    sku: formData.get("sku"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    productTypeId: formData.get("productTypeId"),
  });

  await actionRequirePermission("products:create", async (context) => {
    const productType = await db.orm.public.ProductTypeConfig.where({
      id: parsed.productTypeId,
    }).first();

    if (!productType || !productType.isActive) {
      throw new Error("Le type de produit sélectionné est introuvable ou inactif.");
    }
    if (context.level < productType.minRoleLevelCreate) {
      throw new Error("Votre rôle ne permet pas de créer ce type de produit.");
    }

    await db.orm.public.Product.create({
      name: parsed.name,
      sku: parsed.sku,
      slug: parsed.slug,
      description: parsed.description,
      images: [],
      productTypeId: productType.id,
      userId: context.user.id,
      createdBy: context.user.id,
    });
  });

  revalidatePath("/roles/admin/admin-product");
  redirect("/roles/admin/admin-product?productCreated=1");
}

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
