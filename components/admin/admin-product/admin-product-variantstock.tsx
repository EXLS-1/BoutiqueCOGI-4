import { db } from "@/prisma/db";
import { useState, useEffect } from "react";

interface VariantStockRow {
  id: string;
  warehouse: string;
  quantity: number;
  reserved: number;
  available: number;
  alertThreshold: number;
  lastMovementAt: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string;
  deletedBy: string;
}

export const AdminProductVariantStock = ({ variantId }: { variantId: string }) => {
  const [stocks, setStocks] = useState<VariantStockRow[]>([]);

  useEffect(() => {
    db.orm.public.VariantStock.findMany({
      where: { variantId },
      include: { warehouse: true },
      orderBy: { createdAt: "desc" },
    }).then((data) => {
      setStocks(
        data.map((s) => ({
          id: s.id,
          warehouse: s.warehouse?.name || "—",
          quantity: s.quantity,
          reserved: s.reserved,
          available: (s.quantity || 0) - (s.reserved || 0),
          alertThreshold: s.alertThreshold,
          lastMovementAt: s.lastMovementAt?.toISOString() || "",
          updatedBy: s.updatedBy?.email || "—",
          createdAt: s.createdAt.toISOString(),
          updatedAt: s.updatedAt.toISOString(),
          deletedAt: s.deletedAt?.toISOString() || "—",
          deletedBy: s.deletedBy?.email || "—",
        }))
      );
    });
  }, [variantId]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Gestion de stock Variant</h2>
      {stocks.length > 0 && (
        <div className="overflow-x-auto rounded-md border bg-card p-4">
          <table className="w-full table-auto caption-bottom">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left font-medium">Warehouse</th>
                <th className="text-left font-medium">Quantity</th>
                <th className="text-left font-medium">Reserved</th>
                <th className="text-left font-medium">Available</th>
                <th className="text-left font-medium">Alert Threshold</th>
                <th className="text-left font-medium">Last Movement At</th>
                <th className="text-left font-medium">Updated By</th>
                <th className="text-left font-medium">Created At</th>
                <th className="text-left font-medium">Updated At</th>
                <th className="text-left font-medium">Deleted At</th>
                <th className="text-left font-medium">Deleted By</th>
                <th className="text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((row) => (
                <tr key={row.id} className="hover:bg-muted">
                  <td>{row.warehouse}</td>
                  <td>{row.quantity}</td>
                  <td>{row.reserved}</td>
                  <td>{row.available}</td>
                  <td>{row.alertThreshold}</td>
                  <td>{row.lastMovementAt ? new Date(row.lastMovementAt).toLocaleDateString() : "—"}</td>
                  <td>{row.updatedBy}</td>
                  <td>{new Date(row.createdAt).toLocaleDateString()}</td>
                  <td>{new Date(row.updatedAt).toLocaleDateString()}</td>
                  <td>{row.deletedAt === "—" ? "—" : new Date(row.deletedAt).toLocaleDateString()}</td>
                  <td>{row.deletedBy}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-sm btn-ghost">Voir</button>
                      <button className="btn btn-sm btn-danger">Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {stocks.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Aucune entrée de stock pour cette variante.
        </p>
      )}
    </div>
  );
};