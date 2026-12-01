import { db } from "@/prisma/db";
import { useState } from "react";

interface ProductPriceFormValues {
  currency: string;
  amount: number;
  compareAtPrice?: number | null;
  country: string;
  region: string;
  startsAt: Date;
  endsAt: Date;
}

export const AdminProductProductPrice = ({ variantId }: { variantId: string }) => {
  const [form, setForm] = useState<ProductPriceFormValues>({
    currency: "USD",
    amount: 0,
    compareAtPrice: null,
    country: "",
    region: "",
    startsAt: new Date(),
    endsAt: new Date(),
  });

  const priceData = await db.orm.public.ProductPrice.findFirst({
    where: { variantId },
    include: { variant: { include: { product: true } } },
  });

  if (priceData) {
    setForm({
      currency: priceData.currency,
      amount: priceData.amount,
      compareAtPrice: priceData.compareAtPrice,
      country: priceData.country,
      region: priceData.region,
      startsAt: priceData.startsAt,
      endsAt: priceData.endsAt,
    });
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Prix Product-Variant</h2>
      <form className="grid grid-cols-2 gap-4 p-4 border rounded-md bg-card">
        <div>
          <label className="label">Currency</label>
          <select>
            <option value="USD">USD $</option>
            <option value="EUR">EUR €</option>
            <option value="CAD">CAD $</option>
            <option value="GBP">GBP £</option>
          </select>
        </div>
        <div>
          <label className="label">Amount</label>
          <input type="number" step="0.01" className="input input-bordered" defaultValue={form.amount} />
        </div>
        <div>
          <label className="label">Compare At Price</label>
          <input type="number" step="0.01" className="input input-bordered" defaultValue={form.compareAtPrice ?? ""} />
        </div>
        <div>
          <label className="label">Country</label>
          <input type="text" className="input input-bordered" defaultValue={form.country} />
        </div>
        <div>
          <label className="label">Region</label>
          <input type="text" className="input input-bordered" defaultValue={form.region} />
        </div>
        <div>
          <label className="label">Date de début</label>
          <input type="date" className="input input-bordered" defaultValue={form.startsAt.toISOString().split("T")[0]} />
        </div>
        <div>
          <label className="label">Date de fin</label>
          <input type="date" className="input input-bordered" defaultValue={form.endsAt.toISOString().split("T")[0]} />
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
              <td>{priceData.variant?.sku || "N/A"}</td>
              <td>{priceData.currency}</td>
              <td>{priceData.amount}</td>
              <td>{priceData.compareAtPrice || "—"}</td>
              <td>{priceData.country}</td>
              <td>{priceData.region}</td>
              <td>
                {priceData.startsAt.toLocaleDateString()} -
                {priceData.endsAt.toLocaleDateString()}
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