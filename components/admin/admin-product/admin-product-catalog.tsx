interface ProductVariantRow {
  id: string;
  sku: string;
  createdAt: Date;
  priceOffset: number;
  product: { name: string } | null;
}

/** Tableau de gestion exhaustive de catalogue de produit et product-variant,
 *  incluant les variantes créées il y a moins de 60 jours et les variantes en promotion. */
export const AdminProductCatalog = ({ productVariants }: {
  productVariants: ProductVariantRow[];
}) => {
  // Calcul du seuil pour "récent" (moins de 60 jours)
  const now = new Date();
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  // Filtrer les variantes récentes (< 60 jours)
  const recentVariants = productVariants.filter((v) => new Date(v.createdAt) >= sixtyDaysAgo);

  // Filtrer les variantes en promotion (priceOffset != 0)
  const onPromotionVariants = productVariants.filter((v) => v.priceOffset !== 0);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Catalogue Produits & Variantes</h2>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="card p-3">
          <p className="text-sm text-muted-foreground">
            Variantes récentes (&lt; 60j)
          </p>
          <p className="font-medium">{recentVariants.length}</p>
        </div>
        <div className="card p-3">
          <p className="text-sm text-muted-foreground">Variantes en promotion</p>
          <p className="font-medium">{onPromotionVariants.length}</p>
        </div>
      </div>

      {/* Tableau des variantes récentes */}
      <div className="overflow-x-auto rounded-md border bg-card p-4">
        <table className="w-full table-auto caption-bottom">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left font-medium">Variant SKU</th>
              <th className="text-left font-medium">Produit</th>
              <th className="text-left font-medium">Créé le</th>
              <th className="text-left font-medium">Promotion</th>
              <th className="text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {recentVariants.map((variant) => (
              <tr key={variant.id} className="hover:bg-muted">
                <td>{variant.sku}</td>
                <td>{variant.product?.name || '-'} </td>
                <td>{new Date(variant.createdAt).toLocaleDateString()}</td>
                <td>
                  {variant.priceOffset !== 0 ? (
                    <span className="badge badge-secondary">Oui</span>
                  ) : (
                    <span className="text-sm text-muted-foreground">Non</span>
                  )}
                </td>
                <td>
                  <div className="flex gap-2">
                    <button className="btn btn-sm btn-ghost">Voir</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tableau des variantes en promotion */}
      <div className="overflow-x-auto rounded-md border bg-card p-4">
        <table className="w-full table-auto caption-bottom">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left font-medium">Variant SKU</th>
              <th className="text-left font-medium">Produit</th>
              <th className="text-left font-medium">Prix offset</th>
              <th className="text-left font-medium">Date création</th>
              <th className="text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {onPromotionVariants.map((variant) => (
              <tr key={variant.id} className="hover:bg-muted">
                <td>{variant.sku}</td>
                <td>{variant.product?.name || '-'} </td>
                <td>{variant.priceOffset}</td>
                <td>{new Date(variant.createdAt).toLocaleDateString()}</td>
                <td>
                  <div className="flex gap-2">
                    <button className="btn btn-sm btn-ghost">Modifier</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};