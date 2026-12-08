"use client";

import { useState, useTransition } from "react";
import { publishProductAction } from "@/server/actions/products-actions";
import type { PublicationQueueItem } from "@/lib/products/types";
import { Button } from "@/components/ui/button";

export function ProductPublicationQueue({
  products,
  canApprove,
}: {
  products: PublicationQueueItem[];
  canApprove: boolean;
}) {
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function publish(productId: string) {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await publishProductAction(productId);
        setMessage(result.message);
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "La publication du produit a échoué.",
        );
      }
    });
  }

  return (
    <section
      aria-labelledby="publication-queue-title"
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div>
        <h2 id="publication-queue-title" className="text-xl font-semibold">
          À publier
        </h2>
        <p className="text-sm text-muted-foreground">
          Les produits doivent avoir une variante active et un prix en cours.
        </p>
      </div>
      {message && (
        <p role="status" aria-live="polite" className="text-sm">
          {message}
        </p>
      )}
      {products.length ? (
        <ul className="divide-y divide-border">
          {products.map((product) => (
            <li
              key={product.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-medium">{product.name}</p>
                <p className="text-sm text-muted-foreground">
                  SKU {product.sku} · {product.status} ·{" "}
                  {product.activeVariantCount} variante(s)
                  {product.categoryName ? ` · ${product.categoryName}` : ""}
                </p>
              </div>
              {product.requiresApproval &&
              product.status === "PENDING" &&
              !canApprove ? (
                <span className="text-sm text-muted-foreground">
                  En attente d’approbation
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => publish(product.id)}
                >
                  {isPending
                    ? "Publication…"
                    : product.requiresApproval &&
                        product.status !== "PENDING" &&
                        !canApprove
                      ? "Soumettre pour approbation"
                      : "Publier"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Aucun produit en attente de publication.
        </p>
      )}
    </section>
  );
}
