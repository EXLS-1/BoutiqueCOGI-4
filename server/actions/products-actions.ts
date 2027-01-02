"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionRequirePermission } from "@/lib/auth/server";
import {
  getPublicationBlocker,
  isCurrentProductPrice,
} from "@/lib/products/publication";
import { db } from "@/prisma/db";
import { assertAdminPinForAction } from "@/lib/pin/admin-pin";
import { enqueueAuditEvent } from "@/lib/security/audit/outbox/outbox.service";

const productIdSchema = z.string().uuid("Identifiant de produit invalide.");

export interface ProductActionResult {
  ok: boolean;
  message: string;
}

export async function publishProductAction(
  rawProductId: string,
  stepUpPin: string,
): Promise<ProductActionResult> {
  const productId = productIdSchema.parse(rawProductId);

  const result = await actionRequirePermission(
    "products:publish",
    async (context): Promise<ProductActionResult> => {
      await assertAdminPinForAction(
        context.user.id,
        context.user.level,
        stepUpPin,
        "products:publish",
      );
      return db.transaction(async (tx) => {
        const product = await tx.orm.public.Product.where({ id: productId })
          .include("productType")
          .first();
        if (!product || product.isdeleted || product.isArchived) {
          return { ok: false, message: "Ce produit n'est pas publiable." };
        }
        if (!product.productType.isActive) {
          return {
            ok: false,
            message: "Le type de ce produit est désactivé.",
          };
        }

        const [variants, prices] = await Promise.all([
          tx.orm.public.ProductVariant.where({
            productId,
            isActive: true,
          }).all(),
          tx.orm.public.ProductPrice.where({ productId }).all(),
        ]);
        const now = new Date();
        const hasCurrentPrice = prices.some(
          (price) => isCurrentProductPrice(price, product.currency, now),
        );
        const blocker = getPublicationBlocker({
          status: product.status,
          name: product.name,
          description: product.description,
          activeVariantCount: variants.length,
          hasCurrentPrice,
        });
        if (blocker) return { ok: false, message: blocker };

        const approvalRequired =
          product.productType.requiresApproval && context.level > 2;
        if (approvalRequired && product.status === "PENDING") {
          return {
            ok: false,
            message: "Ce produit attend l’approbation d’un administrateur.",
          };
        }
        const nextStatus = approvalRequired ? "PENDING" : "PUBLISHED";
        const message = approvalRequired
          ? "Le produit a été soumis pour approbation."
          : "Le produit est publié.";

        if (product.status === nextStatus && product.isActive === !approvalRequired) {
          return { ok: true, message };
        }

        if (product.status !== nextStatus) {
          await tx.orm.public.ProductStatusHistory.create({
            productId,
            oldStatus: product.status,
            newStatus: nextStatus,
            reason: approvalRequired
              ? "Soumission du produit pour approbation"
              : "Publication du produit",
            changedById: context.user.id,
          });
        }

        await tx.orm.public.Product.where({ id: productId }).update({
          status: nextStatus,
          isActive: !approvalRequired,
          scheduledAt: null,
          publishedAt: approvalRequired ? null : now,
          publishedById: approvalRequired ? null : context.user.id,
          updatedBy: context.user.id,
        });

        await enqueueAuditEvent(tx, {
          eventType: approvalRequired ? "PRODUCT_SUBMITTED_FOR_APPROVAL" : "PRODUCT_PUBLISHED",
          userId: context.user.id,
          actorId: context.user.id,
          actorType: "user",
          roleLevel: context.level,
          action: approvalRequired ? "PRODUCT_SUBMITTED_FOR_APPROVAL" : "PRODUCT_PUBLISHED",
          entity: "PRODUCT",
          entityId: productId,
          severity: approvalRequired ? "WARNING" : "INFO",
          oldValue: {
            status: product.status,
            isActive: product.isActive,
          },
          newValue: {
            status: nextStatus,
            isActive: !approvalRequired,
          },
          metadata: { source: "products:publish" },
          status: "SUCCESS",
        });

        return { ok: true, message };
      });
    },
  );

  if (result.ok) {
    revalidatePath("/products");
    revalidatePath("/products/[id]", "page");
  }
  return result;
}

export async function archiveProductAction(
  rawProductId: string,
  stepUpPin: string,
): Promise<ProductActionResult> {
  const productId = productIdSchema.parse(rawProductId);
  const result = await actionRequirePermission(
    "products:archive",
    async (context): Promise<ProductActionResult> => {
      await assertAdminPinForAction(
        context.user.id,
        context.user.level,
        stepUpPin,
        "products:archive",
      );
      return db.transaction(async (tx) => {
        const product = await tx.orm.public.Product.where({
          id: productId,
        }).first();
        if (!product || product.isdeleted) {
          return { ok: false, message: "Produit introuvable." };
        }
        if (product.status === "ARCHIVED" && !product.isActive) {
          return { ok: true, message: "Le produit est déjà archivé." };
        }

        await tx.orm.public.ProductStatusHistory.create({
          productId,
          oldStatus: product.status,
          newStatus: "ARCHIVED",
          reason: "Archivage du produit",
          changedById: context.user.id,
        });
        await tx.orm.public.Product.where({ id: productId }).update({
          status: "ARCHIVED",
          isActive: false,
          isArchived: true,
          scheduledAt: null,
          updatedBy: context.user.id,
        });

        await enqueueAuditEvent(tx, {
          eventType: "PRODUCT_ARCHIVED",
          userId: context.user.id,
          actorId: context.user.id,
          actorType: "user",
          roleLevel: context.level,
          action: "PRODUCT_ARCHIVED",
          entity: "PRODUCT",
          entityId: productId,
          severity: "WARNING",
          oldValue: {
            status: product.status,
            isActive: product.isActive,
            isArchived: product.isArchived,
          },
          newValue: {
            status: "ARCHIVED",
            isActive: false,
            isArchived: true,
          },
          metadata: { source: "products:archive" },
          status: "SUCCESS",
        });

        return { ok: true, message: "Le produit est archivé." };
      });
    },
  );

  if (result.ok) {
    revalidatePath("/products");
    revalidatePath("/products/[id]", "page");
  }
  return result;
}
