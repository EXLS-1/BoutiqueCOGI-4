import { db } from "@/prisma/db";

/** Types pour les prix de product-variant basés sur le contrat Prisma */
type ProductPriceField =
  | "currency"
  | "amount"
  | "compareAtPrice"
  | "country"
  | "region"
  | "startsAt"
  | "endsAt";

interface ProductPriceFormValues {
  currency: string;
  amount: number;
  compareAtPrice?: number | null;
  country: string;
  region: string;
  startsAt: Date;
  endsAt: Date;
}

/** Interface for variant creation/edit with price and stock */
interface VariantFormValues {
  productId: string;
  sku: string;
  attributes: string;
  priceOffset: number;
  // Prix fields
  priceCurrency: string;
  priceAmount: number;
  priceCompareAtPrice?: number | null;
  priceCountry: string;
  priceRegion: string;
  priceStartsAt: Date;
  priceEndsAt: Date;
  // Stock fields
  warehouseId: string;
  quantity: number;
  reserved: number;
  alertThreshold: number;
  lastMovementAt: Date;
  updatedBy: string;
}

/** Tableau exhaustif, dynamique et détaillé de création de product et product-variant */
export const AdminProductCrud = () => {
  // Chargement des produits avec leurs variantes
  const products = await db.orm.public.Product.findMany({
    include: {
      category: true,
      variants: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // Chargement de toutes les variantes pour le formulaire de création
  const allVariants = await db.orm.public.ProductVariant.findMany({
    include: { product: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">CRUD Produit & Variant</h2>

      {/* Tableau récapitulatif des produits */}
      <div className="overflow-x-auto rounded-md border bg-card p-4">
        <table className="w-full table-auto caption-bottom">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left font-medium">Nom</th>
              <th className="text-left font-medium">Slug</th>
              <th className="text-left font-medium">Catégorie</th>
              <th className="text-left font-medium">Variantes</th>
              <th className="text-left font-medium">Créé le</th>
              <th className="text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} className="hover:bg-muted">
                <td className="font-medium">{product.name}</td>
                <td>{product.slug || '-'} </td>
                <td>
                  {product.category?.name || '-'}
                </td>
                <td>
                  {product.variants.length > 0
                    ? `${product.variants.length} variant(s)`
                    : <span className="text-sm text-muted-foreground">Aucune</span>}
                </td>
                <td>{product.createdAt.toLocaleDateString()}</td>
                <td>
                  <div className="flex gap-2">
                    <button className="btn btn-sm btn-ghost">
                      Modifier
                    </button>
                    <button className="btn btn-sm btn-danger">
                      Supprimer
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Section création de variante avec prix et stock */}
      <div className="card p-4">
        <h3 className="font-medium mb-3">Créer une nouvelle variante</h3>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const productSelect = event.target.querySelector('select') as HTMLSelectElement;
            const skuInput = event.target.querySelector('input[placeholder="SKU"]') as HTMLInputElement;
            const attrsTextarea = event.target.querySelector('textarea') as HTMLTextAreaElement;
            const priceInput = event.target.querySelector('input[step="0.01"]') as HTMLInputElement;

            if (!productSelect?.value || !skuInput?.value || !attrsTextarea?.value) {
              alert("Veuillez remplir tous les champs requis");
              return;
            }

            // Création de la variante avec prix et stock
            db.orm.public.ProductVariant.create({
              data: {
                product: { connect: { id: productSelect.value } },
                sku: skuInput.value,
                attributes: attrsTextarea.value,
                priceOffset: Number(priceInput?.value) || 0,
                // Création du prix associé
                price: {
                  create: {
                    currency: "USD",
                    amount: 0,
                    compareAtPrice: null,
                    country: "",
                    region: "",
                    startsAt: new Date(),
                    endsAt: new Date(),
                  }
                },
                // Création du stock associé
                variantStocks: {
                  create: {
                    warehouseId: "",
                    quantity: 0,
                    reserved: 0,
                    alertThreshold: 5,
                    lastMovementAt: new Date(),
                    updatedBy: "admin",
                    createdAt: new Date(),
                    updatedAt: new Date(),
                  }
                }
              }
            });
            alert("Variante créée avec prix et stock associés");

            // Réinitialiser le formulaire
            skuInput.value = "";
            attrsTextarea.value = "";
            priceInput?.value = "0";
          }}
        >
          <div>
            <label className="label">Produit</label>
            <select className="select select-bordered w-full">
              <option value="">Sélectionner un produit</option>
              {allVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  Produit {v.product?.name || v.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">SKU</label>
            <input type="text" className="input input-bordered" placeholder="SKU" />
          </div>
          <div>
            <label className="label">Attributs (JSON)</label>
            <textarea
              className="textarea textarea-bordered"
              rows={2}
              placeholder="ex: {\"color\": \"red\"}"
              required
            ></textarea>
          </div>
          <div>
            <label className="label">Prix offset</label>
            <input type="number" className="input input-bordered" step="0.01" />
          </div>
          <button type="submit" className="btn btn-primary">
            Enregistrer la variante
          </button>
        </form>
      </div>
    </div>
  );
};