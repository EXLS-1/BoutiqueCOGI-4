// components/admin/admin-shared/admn-module-groupe.ts
/**
 * Configuration statique des raccourcis du portail admin.
 *
 * - Séparée du composant pour respecter DRY et la testabilité.
 * - Chaque groupe possède des modules spécifiques à son domaine.
 * - Aucune donnée dynamique : uniquement des constantes.
 */

/**
 * Configuration statique de la navigation admin.
 *
 * - Source unique de vérité pour les groupes et leurs modules.
 * - Consommée par AdminModuleSidebar, AdminModuleNav et AdminModuleMain.
 * - Aucune donnée dynamique : uniquement des constantes.
 */

import {
  Activity, BarChart3, Bell, Boxes, ClipboardList, CreditCard,
  Database, FileClock, FileSpreadsheet, FileText, Gauge, HardDrive,
  History, ImageIcon, KeyRound, LayoutDashboard, LockKeyhole, Mail,
  Megaphone, Package, PackageCheck, PackagePlus, PackageSearch, Receipt,
  RotateCcw, Server, Settings, Shield, ShieldCheck, ShoppingBag,
  SlidersHorizontal, Sparkles, Tags, TrendingUp, Truck, UserCheck,
  UserCog, Users, Warehouse,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** Module atomique du portail admin. */
export type AdminModule = {
  /** Titre affiché dans le tag et le répertoire. */
  title: string;
  /** Description courte (< 120 caractères). */
  description: string;
  /** Route interne Next.js vers la page du module. */
  href: string;
  /** Libellé du CTA dans le répertoire. */
  cta: string;
  /** Icône Lucide. */
  icon: LucideIcon;
  /** Classe Tailwind pour la couleur de l'icône. */
  tone: string;
};

/** Groupe de modules — unité de navigation de la sidebar. */
export type AdminModuleGroup = {
  /** Identifiant unique, utilisé dans `?group=`. */
  id: string;
  /** Libellé affiché dans la sidebar. */
  label: string;
  /** Sur-titre (eyebrow) de la section active. */
  eyebrow: string;
  /** Titre principal de la section active. */
  title: string;
  /** Description de la section active. */
  description: string;
  /** Modules rattachés au groupe. */
  modules: AdminModule[];
};
// ====================================
// Données
// ====================================

export const ADMIN_MODULE_GROUPS: AdminModuleGroup[] = [
  
  /* ─────────────────── 01 · DASHBOARD ─────────────────── */
  {
    id: "dashboard",
    label: "01. Dashboard",
    eyebrow: "Vue globale",
    title: "Modules de pilotage",
    description:
      "Accès rapide aux indicateurs (KPI) principaux, journaux et actions prioritaires.",
    modules: [
      {
        title: "Vue Générale",
        description: "Consulter le Tableau de Bord Admin.",
        href: "/admin/dashboard",
        cta: "Afficher",
        icon: ClipboardList,
        tone: "text-cyan-200",
      },
      {
        title: "Alertes opérationnelles",
        description: "Surveiller les seuils critiques et notifications système.",
        href: "/admin/dashboard/alerts",
        cta: "Afficher",
        icon: Activity,
        tone: "text-rose-500",
      },
      {
        title: "Clients",
        description: "Suivre les indicateurs clés liés à la base clients.",
        href: "/admin/users",
        cta: "Afficher",
        icon: Users,
        tone: "text-cyan-500",
      },
      {
        title: "Produits",
        description: "Vue synthétique du catalogue et des statuts produits.",
        href: "/roles/admin/product",
        cta: "Afficher",
        icon: Boxes,
        tone: "text-violet-500",
      },
      {
        title: "Commandes",
        description: "Analyser les volumes, tendances et statuts de commandes.",
        href: "/roles/admin/order",
        cta: "Afficher",
        icon: ShoppingBag,
        tone: "text-blue-500",
      },
      {
        title: "Paniers actifs",
        description: "Suivre les paniers en cours et les taux d'abandon.",
        href: "/roles/admin/dashboard/carts",
        cta: "Afficher",
        icon: PackagePlus,
        tone: "text-amber-500",
      },
      {
        title: "Ventes",
        description: "Indicateurs de chiffre d'affaires et performances.",
        href: "/roles/admin/dashboard/analytics",
        cta: "Afficher",
        icon: BarChart3,
        tone: "text-cyan-200",
      },
      {
        title: "Paiements",
        description: "Synthèse des transactions et rapprochements.",
        href: "/roles/admin/dashboard/treasury",
        cta: "Afficher",
        icon: CreditCard,
        tone: "text-blue-500",
      },
      {
        title: "Chiffre d'affaires",
        description: "Tableau de bord financier et prévisions.",
        href: "/roles/admin/dashboard/revenue",
        cta: "Afficher",
        icon: TrendingUp,
        tone: "text-cyan-200",
      },
      {
        title: "Stock",
        description: "Vue globale des niveaux de stock par entrepôt.",
        href: "/roles/admin/stock",
        cta: "Afficher",
        icon: Warehouse,
        tone: "text-cyan-500",
      },
      {
        title: "Graphiques",
        description: "Visualisations et rapports graphiques interactifs.",
        href: "/roles/admin/dashboard/analytics",
        cta: "Afficher",
        icon: BarChart3,
        tone: "text-indigo-500",
      },
      {
        title: "Audit",
        description: "Visualisations interactifs de l'audit.",
        href: "/roles/admin/dashboard/auditlog",
        cta: "Afficher",
        icon: BarChart3,
        tone: "text-indigo-500",
      },
    ],
  },

  /* ─────────────────── 02 · PRODUITS ─────────────────── */
  {
    id: "products",
    label: "02. Produits",
    eyebrow: "Catalogue",
    title: "Modules produits",
    description:
      "Administrer le catalogue complet : création, fiches, prix, stocks, catalogues, catégories, workflow de publication et analytiques.",
    modules: [
      {
        title: "Dashboard Produits",
        description: "Vue detaillée et opérationnelle avec KPIs, filtres et liste paginée du catalogue.",
        href: "/roles/admin/admin-product",
        cta: "Consulter",
        icon: PackageSearch,
        tone: "text-cyan-200",
      },
      {
        title: "Nouveau Produit",
        description: "Wizard de création 7 étapes : produit, variantes, prix, stock, médias, SEO.",
        href: "/roles/admin/admin-product/crud-product",
        cta: "Créer",
        icon: PackagePlus,
        tone: "text-emerald-500",
      },
      {
        title: "Brouillons & Validation",
        description: "Workflow DRAFT → PENDING → PUBLISHED : soumettre, approuver, programmer, archiver.",
        href: "/admin/products/drafts",
        cta: "Gérer",
        icon: FileClock,
        tone: "text-amber-500",
      },
      {
        title: "Attributs & Options",
        description: "Gérer les attributs produits (taille, couleur, matière) et configurations variantes.",
        href: "/admin/products/attributes",
        cta: "Gérer",
        icon: SlidersHorizontal,
        tone: "text-violet-500",
      },
      {
        title: "Catalogues",
        description: "Gérer les catalogues, prix par catalogue et assignation de visibilité.",
        href: "/admin/products/catalogs",
        cta: "Gérer",
        icon: ShoppingBag,
        tone: "text-indigo-500",
      },
      {
        title: "Catégories",
        description: "Gérer l'arbre des catégories produit (hiérarchie, drag & drop).",
        href: "/admin/products/categories",
        cta: "Gérer",
        icon: Boxes,
        tone: "text-amber-500",
      },
      {
        title: "Tags",
        description: "Gérer les tags produits avec compteur d'utilisation.",
        href: "/admin/products/tags",
        cta: "Gérer",
        icon: Tags,
        tone: "text-emerald-500",
      },
      {
        title: "Inventaire & Stock",
        description: "Gérer les stocks, mouvements (IN/OUT/ADJUSTMENT), réserves et alertes.",
        href: "/admin/products/inventory",
        cta: "Analyser",
        icon: Warehouse,
        tone: "text-rose-500",
      },
      {
        title: "Import CSV",
        description: "Importer des produits en masse via fichier CSV avec validation.",
        href: "/admin/products/import",
        cta: "Importer",
        icon: FileSpreadsheet,
        tone: "text-blue-500",
      },
      {
        title: "Prix & Promotions",
        description: "Gérer les prix multidevises, comparatifs, soldes et promotions.",
        href: "/admin/products/pricing",
        cta: "Gérer",
        icon: CreditCard,
        tone: "text-green-500",
      },
      {
        title: "Analytics Produits",
        description: "Statistiques : vues, ventes, notes, valeur stock et tendances.",
        href: "/admin/products/analytics",
        cta: "Analyser",
        icon: TrendingUp,
        tone: "text-purple-500",
      },
      {
        title: "Médias Produits",
        description: "Gérer les images, vidéos et galeries des fiches produits.",
        href: "/admin/products/media",
        cta: "Gérer",
        icon: ImageIcon,
        tone: "text-pink-500",
      },
      {
        title: "Historique & Audit",
        description: "Consulter l'historique des modifications et la traçabilité des actions.",
        href: "/admin/products/history",
        cta: "Consulter",
        icon: History,
        tone: "text-slate-500",
      },
      {
        title: "Produits Dynamiques",
        description: "Création dynamique rapide : nom + prix → variante + stock auto-créés.",
        href: "/admin/products/dynamic",
        cta: "Créer",
        icon: Sparkles,
        tone: "text-yellow-500",
      },
      {
        title: "Export Catalogue",
        description: "Exporter le catalogue produits (CSV, JSON) avec filtres appliqués.",
        href: "/admin/products/export",
        cta: "Exporter",
        icon: Package,
        tone: "text-teal-500",
      },
    ],
  },

  /* ─────────────────── 03 · INVENTAIRE ─────────────────── */
  {
    id: "inventory",
    label: "03. Inventaire",
    eyebrow: "Inventaire",
    title: "Modules stock",
    description:
      "Suivre les disponibilités, mouvements et besoins d'approvisionnement.",
    modules: [
      {
        title: "État du stock",
        description: "Consulter les quantités disponibles par produit et variante.",
        href: "/admin/stock",
        cta: "Voir le stock",
        icon: Warehouse,
        tone: "text-cyan-200",
      },
      {
        title: "Mouvements",
        description: "Tracer les entrées, sorties, corrections et ajustements.",
        href: "/admin/stock/movements",
        cta: "Analyser",
        icon: Activity,
        tone: "text-amber-500",
      },
      {
        title: "Stock critique",
        description: "Repérer les alertes de rupture ou seuils critiques.",
        href: "/admin/stock/alerts",
        cta: "Vérifier",
        icon: PackageCheck,
        tone: "text-rose-500",
      },
      {
        title: "Ledger",
        description: "Croiser l'inventaire avec les commandes en cours.",
        href: "/admin/order",
        cta: "Voir commandes",
        icon: Truck,
        tone: "text-blue-500",
      },
    ],
  },

  /* ─────────────────── 04 · COMMANDES ─────────────────── */
  {
    id: "orders",
    label: "04. Commandes",
    eyebrow: "Opérations",
    title: "Modules commandes",
    description:
      "Piloter les commandes, paiements, livraisons et contrôles associés.",
    modules: [
      {
        title: "Liste commandes",
        description: "Suivre les commandes, statuts et détails client.",
        href: "/admin/order",
        cta: "Ouvrir",
        icon: ClipboardList,
        tone: "text-blue-500",
      },
      {
        title: "Paiements",
        description: "Vérifier les transactions et rapprochements de paiement.",
        href: "/dashboard/checkout",
        cta: "Contrôler",
        icon: CreditCard,
        tone: "text-cyan-200",
      },
      {
        title: "Expédition",
        description: "Accéder aux données utiles au traitement logistique.",
        href: "/admin/order/shipping",
        cta: "Traiter",
        icon: Truck,
        tone: "text-cyan-500",
      },
      {
        title: "Audit commandes",
        description: "Consulter les traces de modifications sur les commandes.",
        href: "/dashboard/audit",
        cta: "Auditer",
        icon: FileClock,
        tone: "text-amber-500",
      },
    ],
  },

  /* ─────────────────── 05 · PAIEMENTS ─────────────────── */
  {
    id: "payments",
    label: "05. Paiement",
    eyebrow: "Finance",
    title: "Modules paiement",
    description:
      "Surveiller les paiements, validations et réglages financiers.",
    modules: [
      {
        title: "Checkout",
        description: "Consulter les flux de paiement et commandes associées.",
        href: "/dashboard/checkout",
        cta: "Ouvrir",
        icon: CreditCard,
        tone: "text-cyan-200",
      },
      {
        title: "Transactions",
        description: "Vérifier les références, montants et statuts de paiement.",
        href: "/dashboard/treasury",
        cta: "Voir trésorerie",
        icon: Receipt,
        tone: "text-blue-500",
      },
      {
        title: "Paramètres paiement",
        description: "Ajuster les options de paiement et intégrations actives.",
        href: "/dashboard/settings/payments",
        cta: "Configurer",
        icon: SlidersHorizontal,
        tone: "text-slate-500",
      },
    ],
  },

  /* ─────────────────── 06 · UTILISATEURS ─────────────────── */
  {
    id: "users",
    label: "06. Utilisateurs",
    eyebrow: "Personnel",
    title: "Administration utilisateurs",
    description:
      "Raccourcis pour les profils, blocages, permissions et activité.",
    modules: [
      {
        title: "Gestion des Utilisateurs",
        description: "Rechercher, filtrer et administrer les utilisateurs existants.",
        href: "/admin/users",
        cta: "Afficher",
        icon: Users,
        tone: "text-blue-500",
      },
      {
        title: "Compte utilisateur",
        description: "Rechercher, filtrer et administrer les Comptes des utilisateurs existants.",
        href: "/admin/users/accounts",
        cta: "Afficher",
        icon: Users,
        tone: "text-blue-500",
      },
      {
        title: "Rbac utilisateur",
        description: "Comparer et configurer la matrice des permissions par rôle et niveau.",
        href: "/admin/users/rbac",
        cta: "Afficher",
        icon: ShieldCheck,
        tone: "text-cyan-500",
      },
      {
        title: "Role utilisateur",
        description: "Ajuster les rattachements RBAC et niveaux d'accès pour chaque utilisateur.",
        href: "/admin/users/roles",
        cta: "Modifier",
        icon: UserCog,
        tone: "text-violet-500",
      },
      {
        title: "Blocage - Déblocage",
        description: "Identifier les comptes bloqués/debloqués et rétablir un accès valide.",
        href: "/admin/users/blocked",
        cta: "Afficher",
        icon: UserCheck,
        tone: "text-cyan-200",
      },
      {
        title: "Auditlog utilisateur",
        description: "Examiner les événements liés aux comptes et sessions.",
        href: "/admin/users/audit",
        cta: "Afficher",
        icon: FileClock,
        tone: "text-amber-500",
      },
      {
        title: "Paramètre utilisateur",
        description: "Accéder aux réglages applicatifs liés à la gestion des comptes.",
        href: "/admin/users/settings",
        cta: "Afficher",
        icon: Settings,
        tone: "text-slate-500",
      },
    ],
  },

  /* ─────────────────── 07 · RÔLES ─────────────────── */
  {
    id: "roles",
    label: "07. Roles",
    eyebrow: "RBAC",
    title: "Gestion des Roles",
    description:
      "Configurer les niveaux, permissions et protections des roles sensibles.",
    modules: [
      {
        title: "Role - Configuration",
        description: "",
        href: "/roles/admin/admin-role",
        cta: "Afficher",
        icon: Shield,
        tone: "text-cyan-200",
      },
       {
        title: "Role - Permissions",
        description: "",
        href: "/roles/admin/role_permissions",
        cta: "Afficher",
        icon: UserCog,
        tone: "text-violet-500",
      },
      {
        title: "Role - Restrictions",
        description: "",
        href: "/roles/admin/role_restrictions",
        cta: "Afficher",
        icon: ShieldCheck,
        tone: "text-cyan-500",
      },
      {
        title: "Roles - attributs & audit ",
        description: "Contrôler les changements de droits et les opérations critiques.",
        href: "/roles/admin/role_audit",
        cta: "Afficher",
        icon: FileClock,
        tone: "text-amber-500",
      },
    ],
  },

  /* ─────────────────── 08 · SÉCURITÉ 2FA ─────────────────── */
  {
    id: "security",
    label: "08. Sécurité 2FA",
    eyebrow: "Sécurité",
    title: "Sécurité et double authentification",
    description:
      "Options dédiées au 2FA, aux sessions et aux contrôles sensibles.",
    modules: [
      {
        title: "Configuration 2FA",
        description: "Activer, vérifier ou mettre à jour l'authentification à deux facteurs.",
        href: "/admin/setup-2fa",
        cta: "Configurer",
        icon: KeyRound,
        tone: "text-cyan-200",
      },
      {
        title: "Vérification 2FA",
        description: "Valider les sessions administrateur protégées par code.",
        href: "/admin/verify-2fa",
        cta: "Vérifier",
        icon: LockKeyhole,
        tone: "text-rose-500",
      },
      {
        title: "Contexte sécurité",
        description: "Consulter les traces et signaux liés aux accès privilégiés.",
        href: "/dashboard/audit",
        cta: "Consulter",
        icon: Activity,
        tone: "text-amber-500",
      },
    ],
  },

  /* ─────────────────── 09 · PARAMÈTRES ─────────────────── */
  {
    id: "settings",
    label: "09. Paramètres",
    eyebrow: "Configuration",
    title: "Modules de configuration",
    description:
      "Raccourcis vers les réglages système, sécurité, rôles et application.",
    modules: [
      {
        title: "Paramètres généraux",
        description: "Modifier les réglages principaux de l'administration.",
        href: "/dashboard/settings",
        cta: "Ouvrir",
        icon: Settings,
        tone: "text-slate-500",
      },
      {
        title: "Paramètres avancés",
        description: "Accéder aux options avancées réservées aux administrateurs.",
        href: "/admin/settings/advanced",
        cta: "Avancé",
        icon: SlidersHorizontal,
        tone: "text-cyan-500",
      },
      {
        title: "Sécurité",
        description: "Revoir les protections d'accès et contrôles privilégiés.",
        href: "/admin/setup-2fa",
        cta: "Sécuriser",
        icon: LockKeyhole,
        tone: "text-rose-500",
      },
      {
        title: "Rôles et permissions",
        description: "Configurer les rôles disponibles et leurs permissions.",
        href: "/roles/admin/admin-role",
        cta: "Rôles",
        icon: ShieldCheck,
        tone: "text-cyan-200",
      },
    ],
  },

  /* ─────────────────── 10 · MARKETING ─────────────────── */
  {
    id: "marketing",
    label: "10. Marketing",
    eyebrow: "Marketing",
    title: "Modules marketing",
    description:
      "Piloter les campagnes, promotions et codes de réduction.",
    modules: [
      {
        title: "Campagnes",
        description: "Créer et suivre les campagnes promotionnelles en cours.",
        href: "/admin/marketing/campaigns",
        cta: "Gérer",
        icon: Megaphone,
        tone: "text-rose-500",
      },
      {
        title: "Codes promo",
        description: "Générer, activer ou révoquer les codes de réduction.",
        href: "/admin/marketing/coupons",
        cta: "Gérer",
        icon: Tags,
        tone: "text-amber-500",
      },
      {
        title: "Bannières",
        description: "Administrer les visuels promotionnels du site.",
        href: "/admin/marketing/banners",
        cta: "Configurer",
        icon: LayoutDashboard,
        tone: "text-violet-500",
      },
      {
        title: "Email marketing",
        description: "Planifier et analyser les envois d'emails transactionnels.",
        href: "/admin/marketing/emails",
        cta: "Ouvrir",
        icon: Mail,
        tone: "text-blue-500",
      },
    ],
  },

  /* ─────────────────── 11 · RETOURS & REMBOURSEMENTS ─────────────────── */
  {
    id: "returns",
    label: "11. Retours",
    eyebrow: "SAV",
    title: "Retours et remboursements",
    description:
      "Traiter les demandes de retour, remboursements et litiges clients.",
    modules: [
      {
        title: "Liste des retours",
        description: "Consulter et traiter les demandes de retour en attente.",
        href: "/admin/returns",
        cta: "Ouvrir",
        icon: RotateCcw,
        tone: "text-amber-500",
      },
      {
        title: "Remboursements",
        description: "Valider ou rejeter les remboursements en cours.",
        href: "/admin/returns/refunds",
        cta: "Traiter",
        icon: Receipt,
        tone: "text-rose-500",
      },
      {
        title: "Politique retour",
        description: "Configurer les règles, délais et conditions de retour.",
        href: "/admin/returns/policy",
        cta: "Configurer",
        icon: SlidersHorizontal,
        tone: "text-cyan-500",
      },
    ],
  },

  /* ─────────────────── 12 · ANALYTICS ─────────────────── */
  {
    id: "analytics",
    label: "12. Analytics",
    eyebrow: "Analytique",
    title: "Modules analytiques",
    description:
      "Rapports de performance, tendances et indicateurs de conversion.",
    modules: [
      {
        title: "Rapports ventes",
        description: "Analyser les performances commerciales par période.",
        href: "/dashboard/analytics/sales",
        cta: "Consulter",
        icon: BarChart3,
        tone: "text-blue-500",
      },
      {
        title: "Tendances",
        description: "Identifier les produits et catégories en croissance.",
        href: "/dashboard/analytics/trends",
        cta: "Explorer",
        icon: TrendingUp,
        tone: "text-cyan-200",
      },
      {
        title: "Conversion",
        description: "Suivre les taux de conversion et points de friction.",
        href: "/dashboard/analytics/conversion",
        cta: "Analyser",
        icon: Gauge,
        tone: "text-violet-500",
      },
      {
        title: "Panier moyen",
        description: "Mesurer la valeur moyenne des commandes.",
        href: "/dashboard/analytics/aov",
        cta: "Voir",
        icon: ShoppingBag,
        tone: "text-amber-500",
      },
    ],
  },

  /* ─────────────────── 13 · NOTIFICATIONS ─────────────────── */
  {
    id: "notifications",
    label: "13. Notifications",
    eyebrow: "Communication",
    title: "Modules notifications",
    description:
      "Gérer les templates, canaux et historiques de notifications.",
    modules: [
      {
        title: "Templates",
        description: "Éditer les modèles de notifications email et push.",
        href: "/admin/notifications/templates",
        cta: "Éditer",
        icon: Mail,
        tone: "text-blue-500",
      },
      {
        title: "Historique",
        description: "Consulter l'historique des notifications envoyées.",
        href: "/admin/notifications/history",
        cta: "Consulter",
        icon: Bell,
        tone: "text-amber-500",
      },
      {
        title: "Paramètres",
        description: "Configurer les canaux et règles de déclenchement.",
        href: "/admin/notifications/settings",
        cta: "Configurer",
        icon: Settings,
        tone: "text-slate-500",
      },
    ],
  },

  /* ─────────────────── 14 · HEALTH ─────────────────── */
  {
    id: "health",
    label: "14. Santé système",
    eyebrow: "Infrastructure",
    title: "Modules de supervision",
    description:
      "Surveiller l'état des services, bases de données et performances.",
    modules: [
      {
        title: "Système",
        description: "Vérifier l'état général du serveur et des services.",
        href: "/admin/health/system",
        cta: "Vérifier",
        icon: Server,
        tone: "text-cyan-200",
      },
      {
        title: "Base de données",
        description: "Consulter les métriques PostgreSQL et Prisma.",
        href: "/admin/health/database",
        cta: "Consulter",
        icon: Database,
        tone: "text-cyan-500",
      },
      {
        title: "Cache & Stockage",
        description: "Surveiller l'utilisation du cache et du stockage disque.",
        href: "/admin/health/storage",
        cta: "Analyser",
        icon: HardDrive,
        tone: "text-amber-500",
      },
      {
        title: "Journaux",
        description: "Accéder aux logs applicatifs et erreurs système.",
        href: "/admin/health/logs",
        cta: "Ouvrir",
        icon: FileClock,
        tone: "text-rose-500",
      },
    ],
  },

  /* ─────────────────── 15 · POLITIQUES & CONDITIONS ─────────────────── */
  {
    id: "policies",
    label: "15. Politiques & Conditions",
    eyebrow: "Juridique",
    title: "Politiques et conditions",
    description:
      "Administrer les documents légaux, conditions générales et règles de confidentialité.",
    modules: [
      {
        title: "Politique de Vente",
        description:
          "Définir les règles commerciales, modalités de vente et conditions tarifaires.",
        href: "/admin/policies/sales",
        cta: "Gérer",
        icon: Receipt,
        tone: "text-cyan-200",
      },
      {
        title: "Conditions Générales",
        description:
          "Rédiger et mettre à jour les CGV/CGU applicables à la plateforme.",
        href: "/admin/policies/terms",
        cta: "Éditer",
        icon: FileText,
        tone: "text-cyan-500",
      },
      {
        title: "Politique d'Usage",
        description:
          "Encadrer les droits et devoirs des utilisateurs sur la plateforme.",
        href: "/admin/policies/usage",
        cta: "Consulter",
        icon: UserCheck,
        tone: "text-violet-500",
      },
      {
        title: "Confidentialité",
        description:
          "Gérer la politique de protection des données personnelles et RGPD.",
        href: "/admin/policies/privacy",
        cta: "Sécuriser",
        icon: LockKeyhole,
        tone: "text-rose-500",
      },
    ],
  },

];

/* ------------------------------------------------------------------ */
/*  Helpers de résolution                                              */
/* ------------------------------------------------------------------ */

/** ID du groupe par défaut (premier de la liste). */
export const DEFAULT_ADMIN_GROUP_ID = ADMIN_MODULE_GROUPS[0].id;

/** Type guard : `value` correspond-il à un `id` de groupe connu ? */
export function isAdminGroupId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ADMIN_MODULE_GROUPS.some((group) => group.id === value)
  );
}

/**
 * Résout un groupe à partir d'une valeur brute d'URL.
 * Retourne le groupe correspondant, sinon le groupe par défaut.
 * Ne lève jamais : dégradation contrôlée pour l'UI.
 */
export function resolveAdminGroup(raw?: string | null): AdminModuleGroup {
  if (isAdminGroupId(raw)) {
    return ADMIN_MODULE_GROUPS.find((group) => group.id === raw)!;
  }
  return ADMIN_MODULE_GROUPS[0];
}