// components/admin/admin-product/admin-product-productprice.tsx

import { db } from "@/prisma/db";
import { CURRENCY_CODES } from "@/lib/utils/currency";

export const AdminProductProductPrice = async ({
  variantId,
}: {
  variantId?: string;
}) => {
  const variant = variantId
    ? await db.orm.public.ProductVariant.where({ id: variantId }).first()
    : null;
  const priceData = variant
    ? await db.orm.public.ProductPrice
        .where({ productId: variant.productId })
        .first()
    : null;
  const defaultDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Prix Product-Variant</h2>
      <form className="grid grid-cols-2 gap-4 p-4 border rounded-md bg-card">
        <div>
          <label className="label">Currency</label>
          <select defaultValue={priceData?.currency ?? "USD"}>
            {CURRENCY_CODES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Amount</label>
          <input type="number" step="0.01" className="input input-bordered" defaultValue={priceData ? Number(priceData.amount) : 0} />
        </div>
        <div>
          <label className="label">Compare At Price</label>
          <input type="number" step="0.01" className="input input-bordered" defaultValue={priceData?.compareAtPrice ?? ""} />
        </div>
        <div>
          <label className="label">Country</label>
          <input type="text" className="input input-bordered" defaultValue={priceData?.country ?? ""} />
        </div>
        <div>
          <label className="label">Region</label>
          <input type="text" className="input input-bordered" defaultValue={priceData?.region ?? ""} />
        </div>
        <div>
          <label className="label">Date de début</label>
          <input type="date" className="input input-bordered" defaultValue={priceData?.startsAt?.toISOString().slice(0, 10) ?? defaultDate} />
        </div>
        <div>
          <label className="label">Date de fin</label>
          <input type="date" className="input input-bordered" defaultValue={priceData?.endsAt?.toISOString().slice(0, 10) ?? defaultDate} />
        </div>
        <div>
          <button type="submit" className="btn btn-primary w-full">Enregistrer le prix</button>
        </div>
      </form>
      {priceData && (
        <table className="w-full table-auto caption-bottom">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left font-medium">Variant</th>
              <th className="text-left font-medium">Currency</th>
              <th className="text-left font-medium">Amount</th>
              <th className="text-left font-medium">Compare At Price</th>
              <th className="text-left font-medium">Country</th>
              <th className="text-left font-medium">Region</th>
              <th className="text-left font-medium">Période</th>
              <th className="text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr key={priceData.id} className="hover:bg-muted">
              <td>{variant?.sku || "N/A"}</td>
              <td>{priceData.currency}</td>
              <td>{priceData.amount}</td>
              <td>{priceData.compareAtPrice || "—"}</td>
              <td>{priceData.country}</td>
              <td>{priceData.region}</td>
              <td>
                {priceData.startsAt?.toLocaleDateString() ?? "—"} -
                {priceData.endsAt?.toLocaleDateString() ?? "—"}
              </td>
              <td>
                <div className="flex gap-2">
                  <button className="btn btn-sm btn-ghost">Modifier</button>
                  <button className="btn btn-sm btn-danger">Supprimer</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
};