import { db } from "@/prisma/db";
import { createProductVariantAction } from "@/server/actions/admin-products";

/** Tableau exhaustif, dynamique et détaillé de création de product et product-variant */
export const AdminProductCrud = async () => {
  // Chargement des produits avec leurs variantes
  const products = await db.orm.public.Product
    .include("category")
    .include("variants")
    .orderBy((product) => product.createdAt.desc())
    .all();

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
        <form action={createProductVariantAction}>
          <div>
            <label className="label">Produit</label>
            <select
              name="productId"
              className="select select-bordered w-full"
              required
              defaultValue=""
            >
              <option value="">Sélectionner un produit</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">SKU</label>
            <input
              name="sku"
              type="text"
              className="input input-bordered"
              placeholder="SKU"
              required
            />
          </div>
          <div>
            <label className="label">Attributs (JSON)</label>
            <textarea
              name="attributes"
              className="textarea textarea-bordered"
              rows={2}
              placeholder='ex: {"color": "red"}'
              defaultValue="{}"
              required
            />
          </div>
          <div>
            <label className="label">Prix offset</label>
            <input
              name="priceOffset"
              type="number"
              className="input input-bordered"
              step="1"
              defaultValue="0"
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={products.length === 0}
          >
            Enregistrer la variante
          </button>
        </form>
      </div>
    </div>
  );
};