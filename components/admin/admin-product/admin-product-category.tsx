import { db } from "@/prisma/db";

/** Tableau dynamique recapitulant les différents groupes de categories de product-variant */
export const AdminProductCategory = () => {
  // Chargement des catégories avec le compte de produits associés
  const categories = await db.orm.public.Category.findMany({
    include: {
      products: true,
      _count: {
        select: { products: true },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Groupes de catégories de variantes</h2>

      <div className="overflow-x-auto rounded-md border bg-card p-4">
        <table className="w-full table-auto caption-bottom">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left font-medium">Nom de catégorie</th>
              <th className="text-left font-medium">Nombre de produits</th>
              <th className="text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-muted">
                <td>{cat.name}</td>
                <td>{cat._count.products}</td>
                <td>
                  <div className="flex gap-2">
                    <button className="btn btn-sm btn-ghost">Voir détails</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Aide / explication */}
      <div className="card p-4">
        <p className="text-sm text-muted-foreground">
          Cette vue recense chaque catégorie de product-variant accompagnée du nombre
          de produits qui lui sont associés, selon la source de vérité Prisma.
        </p>
      </div>
    </div>
  );
};