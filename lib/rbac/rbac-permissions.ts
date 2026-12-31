/**
 * @file lib/rbac/rbac-permissions.ts
 * @description Liste exhaustive des permissions et restrictions RBAC.
 * Basé sur le contract.prisma (models, relations, enums).
 *
 * Convention des codes : "<resource>:<action>"
 * Exemple : "users:read", "orders:update_status"
 *
 * Chaque permission est ON (accordée) ou OFF (refusée) par rôle.
 * Les restrictions suivent la même logique (ON = restriction active).
 */

import { type Role, ROLE_LEVELS } from "@/lib/rbac/rbac";

// ─────────────────────────────────────────────────────────────
// CATALOGUE DES PERMISSIONS  (code → meta)
// ─────────────────────────────────────────────────────────────

export type PermissionCode = string

export interface PermissionDef {
  code:        PermissionCode
  name:        string
  category:    PermissionCategory
  isDangerous: boolean
  description: string
}

export type PermissionCategory =
  | "system"
  | "rbac"
  | "users"
  | "auth_security"
  | "products"
  | "catalog"
  | "inventory"
  | "orders"
  | "payments"
  | "finance"
  | "returns"
  | "delivery"
  | "wishlist"
  | "cart"
  | "reviews"
  | "media"
  | "analytics"
  | "notifications"
  | "config"
  | "seo"

// ─────────────────────────────────────────────────────────────
// DÉFINITION DE TOUTES LES PERMISSIONS
// ─────────────────────────────────────────────────────────────

export const PERMISSIONS: Record<PermissionCode, PermissionDef> = {

  // ── SYSTEM ───────────────────────────────────────────────
  "system:full_access": {
    code: "system:full_access", name: "Accès système total",
    category: "system", isDangerous: true,
    description: "Accès illimité à toutes les ressources système. Réservé SUPER_ADMIN.",
  },
  "system:config_read": {
    code: "system:config_read", name: "Lire la configuration système",
    category: "system", isDangerous: false,
    description: "Lecture de AppConfig, SystemConfiguration, ExchangeRate.",
  },
  "system:config_write": {
    code: "system:config_write", name: "Modifier la configuration système",
    category: "system", isDangerous: true,
    description: "Écriture/mise à jour de AppConfig, SystemConfiguration.",
  },
  "system:audit_read": {
    code: "system:audit_read", name: "Lire les audits système",
    category: "system", isDangerous: false,
    description: "Lecture de UserAudit, AuditLog.",
  },
  "system:audit_manage": {
    code: "system:audit_manage", name: "Administrer le centre d'audit",
    category: "system", isDangerous: true,
    description: "Gérer le registre des événements, la rétention, les archives et l'intégrité d'audit.",
  },
  "security:monitoring_manage": {
    code: "security:monitoring_manage", name: "Gérer la surveillance de sécurité",
    category: "system", isDangerous: true,
    description: "Configurer les règles de détection, traiter les alertes et gérer les incidents de sécurité.",
  },
  "security:approvals_decide": {
    code: "security:approvals_decide", name: "Décider des demandes d'approbation",
    category: "system", isDangerous: true,
    description: "Approuver ou rejeter des demandes soumises au centre de gouvernance selon la politique applicable.",
  },
  "system:exchange_rate_write": {
    code: "system:exchange_rate_write", name: "Mettre à jour les taux de change",
    category: "system", isDangerous: false,
    description: "Création et mise à jour des ExchangeRate.",
  },

  // ── RBAC ─────────────────────────────────────────────────
  "rbac:role_assign": {
    code: "rbac:role_assign", name: "Assigner un rôle",
    category: "rbac", isDangerous: true,
    description: "Valider et assigner un rôle à un utilisateur (RoleAssignment). SUPER_ADMIN uniquement.",
  },
  "rbac:role_read": {
    code: "rbac:role_read", name: "Lire les rôles",
    category: "rbac", isDangerous: false,
    description: "Lire RoleConfig, RoleAssignment, Permission.",
  },
  "rbac:role_config_write": {
    code: "rbac:role_config_write", name: "Configurer les rôles",
    category: "rbac", isDangerous: true,
    description: "Créer/modifier RoleConfig, RolePermission. SUPER_ADMIN uniquement.",
  },
  "rbac:permission_override": {
    code: "rbac:permission_override", name: "Écraser une permission",
    category: "rbac", isDangerous: true,
    description: "Créer/modifier PermissionOverride pour un utilisateur.",
  },
  "rbac:role_block": {
    code: "rbac:role_block", name: "Bloquer une assignation de rôle",
    category: "rbac", isDangerous: true,
    description: "Bloquer/débloquer une RoleAssignment.",
  },

  // ── USERS ─────────────────────────────────────────────────
  "users:read_own": {
    code: "users:read_own", name: "Lire son propre profil",
    category: "users", isDangerous: false,
    description: "Accès en lecture à son propre User, UserPreferences, UserSecurity.",
  },
  "users:read_all": {
    code: "users:read_all", name: "Lire tous les profils",
    category: "users", isDangerous: false,
    description: "Accès en lecture à tous les Users.",
  },
  "users:read_pending_delivery": {
    code: "users:read_pending_delivery", name: "Lire les profils en attente de livraison",
    category: "users", isDangerous: false,
    description: "Lire les profils des utilisateurs ayant une commande en attente de livraison/vente à domicile.",
  },
  "users:update_own": {
    code: "users:update_own", name: "Modifier son propre profil",
    category: "users", isDangerous: false,
    description: "Mise à jour de son User, UserPreferences.",
  },
  "users:update_any": {
    code: "users:update_any", name: "Modifier n'importe quel profil",
    category: "users", isDangerous: true,
    description: "Mise à jour de n'importe quel User.",
  },
  "users:delete_any": {
    code: "users:delete_any", name: "Supprimer un compte utilisateur",
    category: "users", isDangerous: true,
    description: "Soft-delete d'un compte (UserAudit, DeletedAccountRegistry).",
  },
  "users:restore": {
    code: "users:restore", name: "Restaurer un compte supprimé",
    category: "users", isDangerous: true,
    description: "Restaurer un compte depuis DeletedAccountRegistry.",
  },
  "users:block": {
    code: "users:block", name: "Bloquer/Débloquer un utilisateur",
    category: "users", isDangerous: true,
    description: "Modifier UserSecurity.isBlocked, blockedAt, blockedUntil.",
  },
  "users:manage_quota": {
    code: "users:manage_quota", name: "Gérer les quotas utilisateur",
    category: "users", isDangerous: false,
    description: "Lire/modifier UserQuota.",
  },
  "users:read_addresses": {
    code: "users:read_addresses", name: "Lire les adresses d'un utilisateur",
    category: "users", isDangerous: false,
    description: "Accès en lecture aux Address d'un utilisateur.",
  },
  "users:manage_addresses_own": {
    code: "users:manage_addresses_own", name: "Gérer ses propres adresses",
    category: "users", isDangerous: false,
    description: "CRUD sur ses propres Address.",
  },

  // ── AUTH & SÉCURITÉ ────────────────────────────────────────
  "auth:manage_sessions": {
    code: "auth:manage_sessions", name: "Gérer les sessions",
    category: "auth_security", isDangerous: true,
    description: "Lire/révoquer les Session de n'importe quel utilisateur.",
  },
  "auth:manage_own_session": {
    code: "auth:manage_own_session", name: "Gérer sa propre session",
    category: "auth_security", isDangerous: false,
    description: "Lire/révoquer ses propres Session.",
  },
  "auth:manage_2fa": {
    code: "auth:manage_2fa", name: "Gérer le 2FA global",
    category: "auth_security", isDangerous: true,
    description: "Lire/forcer le 2FA (TwoFactor, TwoFactorBackupCode) pour n'importe quel compte.",
  },
  "auth:manage_own_2fa": {
    code: "auth:manage_own_2fa", name: "Gérer son propre 2FA",
    category: "auth_security", isDangerous: false,
    description: "Activer/désactiver son propre TwoFactor.",
  },
  "auth:read_login_attempts": {
    code: "auth:read_login_attempts", name: "Lire les tentatives de connexion",
    category: "auth_security", isDangerous: false,
    description: "Accès à LoginAttempt, TwoFactorAttempt.",
  },
  "auth:manage_password_policy": {
    code: "auth:manage_password_policy", name: "Gérer la politique de mot de passe",
    category: "auth_security", isDangerous: true,
    description: "CRUD sur PasswordPolicy.",
  },
  "auth:read_password_history": {
    code: "auth:read_password_history", name: "Lire l'historique des mots de passe",
    category: "auth_security", isDangerous: false,
    description: "Accès à PasswordHistory.",
  },
  "auth:force_password_change": {
    code: "auth:force_password_change", name: "Forcer le changement de mot de passe",
    category: "auth_security", isDangerous: true,
    description: "Modifier UserSecurity.forcePasswordChange.",
  },

  // ── PRODUITS ───────────────────────────────────────────────
  "products:read": {
    code: "products:read", name: "Lire le catalogue produits",
    category: "products", isDangerous: false,
    description: "Accès en lecture aux Product publiés (status=PUBLISHED, isActive=true).",
  },
  "products:read_all": {
    code: "products:read_all", name: "Lire tous les produits (tous statuts)",
    category: "products", isDangerous: false,
    description: "Accès à tous les Product quel que soit leur status.",
  },
  "products:create": {
    code: "products:create", name: "Créer un produit",
    category: "products", isDangerous: false,
    description: "Création d'un Product (DRAFT).",
  },
  "products:update": {
    code: "products:update", name: "Modifier un produit",
    category: "products", isDangerous: false,
    description: "Mise à jour d'un Product existant.",
  },
  "products:delete": {
    code: "products:delete", name: "Supprimer un produit",
    category: "products", isDangerous: true,
    description: "Soft-delete d'un Product (isdeleted=true).",
  },
  "products:publish": {
    code: "products:publish", name: "Publier un produit",
    category: "products", isDangerous: false,
    description: "Changer le status d'un Product vers PUBLISHED (ProductStatusHistory).",
  },
  "products:archive": {
    code: "products:archive", name: "Archiver un produit",
    category: "products", isDangerous: false,
    description: "Changer le status d'un Product vers ARCHIVED.",
  },
  "products:manage_variants": {
    code: "products:manage_variants", name: "Gérer les variantes",
    category: "products", isDangerous: false,
    description: "CRUD sur ProductVariant.",
  },
  "products:manage_images": {
    code: "products:manage_images", name: "Gérer les images produit",
    category: "products", isDangerous: false,
    description: "CRUD sur ProductImage.",
  },
  "products:manage_tags": {
    code: "products:manage_tags", name: "Gérer les tags produit",
    category: "products", isDangerous: false,
    description: "CRUD sur Tag, ProductTag.",
  },
  "products:manage_attributes": {
    code: "products:manage_attributes", name: "Gérer les attributs produit",
    category: "products", isDangerous: false,
    description: "CRUD sur ProductAttribute, ProductAttributeValue.",
  },
  "products:manage_pricing": {
    code: "products:manage_pricing", name: "Gérer les prix produit",
    category: "products", isDangerous: false,
    description: "CRUD sur ProductPrice.",
  },
  "products:read_views": {
    code: "products:read_views", name: "Lire les vues produit",
    category: "products", isDangerous: false,
    description: "Accès à ProductView.",
  },
  "products:manage_type_config": {
    code: "products:manage_type_config", name: "Gérer les types de produit",
    category: "products", isDangerous: true,
    description: "CRUD sur ProductTypeConfig.",
  },

  // ── CATALOGUE ─────────────────────────────────────────────
  "catalog:read": {
    code: "catalog:read", name: "Lire les catalogues",
    category: "catalog", isDangerous: false,
    description: "Accès en lecture à Catalog, Category, CatalogProduct, CategoryProduct.",
  },
  "catalog:manage": {
    code: "catalog:manage", name: "Gérer les catalogues",
    category: "catalog", isDangerous: false,
    description: "CRUD sur Catalog, Category, CatalogProduct, CategoryProduct.",
  },

  // ── INVENTAIRE ────────────────────────────────────────────
  "inventory:read": {
    code: "inventory:read", name: "Lire l'inventaire",
    category: "inventory", isDangerous: false,
    description: "Lecture de Stock, VariantStock, InventorySnapshot, InventoryTransaction.",
  },
  "inventory:update": {
    code: "inventory:update", name: "Mettre à jour le stock",
    category: "inventory", isDangerous: false,
    description: "Modification de Stock, VariantStock, StockMovement.",
  },
  "inventory:manage_warehouses": {
    code: "inventory:manage_warehouses", name: "Gérer les entrepôts",
    category: "inventory", isDangerous: false,
    description: "CRUD sur Warehouse.",
  },
  "inventory:manage_suppliers": {
    code: "inventory:manage_suppliers", name: "Gérer les fournisseurs",
    category: "inventory", isDangerous: false,
    description: "CRUD sur Supplier, PurchaseOrder.",
  },
  "inventory:manage_reservations": {
    code: "inventory:manage_reservations", name: "Gérer les réservations de stock",
    category: "inventory", isDangerous: false,
    description: "CRUD sur StockReservation.",
  },

  // ── COMMANDES ─────────────────────────────────────────────
  "orders:read_own": {
    code: "orders:read_own", name: "Lire ses propres commandes",
    category: "orders", isDangerous: false,
    description: "Accès en lecture à ses propres Order, OrderItem, OrderAddress.",
  },
  "orders:read_all": {
    code: "orders:read_all", name: "Lire toutes les commandes",
    category: "orders", isDangerous: false,
    description: "Accès en lecture à tous les Order.",
  },
  "orders:read_assigned": {
    code: "orders:read_assigned", name: "Lire les commandes assignées",
    category: "orders", isDangerous: false,
    description: "Lire les Order assignées à l'agent (livraison/vente à domicile).",
  },
  "orders:update_status": {
    code: "orders:update_status", name: "Mettre à jour le statut d'une commande",
    category: "orders", isDangerous: false,
    description: "Modifier Order.status (OrderStatusHistory).",
  },
  "orders:cancel": {
    code: "orders:cancel", name: "Annuler une commande",
    category: "orders", isDangerous: true,
    description: "Passer une Order au statut CANCELLED.",
  },
  "orders:create": {
    code: "orders:create", name: "Créer une commande",
    category: "orders", isDangerous: false,
    description: "Créer une Order (checkout).",
  },
  "orders:manage_shipping": {
    code: "orders:manage_shipping", name: "Gérer l'expédition",
    category: "orders", isDangerous: false,
    description: "CRUD sur Shipment, ShippingMethod.",
  },
  "orders:read_invoices": {
    code: "orders:read_invoices", name: "Lire les factures",
    category: "orders", isDangerous: false,
    description: "Accès à Invoice.",
  },
  "orders:manage_invoices": {
    code: "orders:manage_invoices", name: "Gérer les factures",
    category: "orders", isDangerous: false,
    description: "CRUD sur Invoice.",
  },

  // ── PAIEMENTS ─────────────────────────────────────────────
  "payments:read": {
    code: "payments:read", name: "Lire les paiements",
    category: "payments", isDangerous: false,
    description: "Accès à Payment, PaymentAudit, IdempotencyKey.",
  },
  "payments:manage": {
    code: "payments:manage", name: "Gérer les paiements",
    category: "payments", isDangerous: true,
    description: "Actions sur Payment (remboursement technique, replay). Accès PaymentAudit.",
  },
  "payments:manage_billing_methods": {
    code: "payments:manage_billing_methods", name: "Gérer les méthodes de paiement",
    category: "payments", isDangerous: false,
    description: "CRUD sur BillingMethod.",
  },

  // ── FINANCE ──────────────────────────────────────────────
  "finance:read_reports": {
    code: "finance:read_reports", name: "Lire les rapports financiers",
    category: "finance", isDangerous: false,
    description: "Accès aux données agrégées de commandes, paiements, remboursements.",
  },
  "finance:manage_taxes": {
    code: "finance:manage_taxes", name: "Gérer les taxes",
    category: "finance", isDangerous: false,
    description: "CRUD sur TaxClass.",
  },
  "finance:manage_coupons": {
    code: "finance:manage_coupons", name: "Gérer les coupons",
    category: "finance", isDangerous: false,
    description: "CRUD sur Coupon, CouponUsage.",
  },
  "finance:manage_gift_cards": {
    code: "finance:manage_gift_cards", name: "Gérer les cartes cadeaux",
    category: "finance", isDangerous: false,
    description: "CRUD sur GiftCard, GiftCardRedemption.",
  },

  // ── RETOURS & REMBOURSEMENTS ──────────────────────────────
  "returns:read": {
    code: "returns:read", name: "Lire les retours",
    category: "returns", isDangerous: false,
    description: "Accès à Return, ReturnItem, ReturnStatus.",
  },
  "returns:manage": {
    code: "returns:manage", name: "Gérer les retours",
    category: "returns", isDangerous: false,
    description: "Approuver/rejeter les Return. CRUD ReturnItem.",
  },
  "returns:process_refund": {
    code: "returns:process_refund", name: "Traiter les remboursements",
    category: "returns", isDangerous: true,
    description: "Créer et mettre à jour des Refund, RefundItem.",
  },

  // ── LIVRAISON ────────────────────────────────────────────
  "delivery:read_assigned": {
    code: "delivery:read_assigned", name: "Lire les livraisons assignées",
    category: "delivery", isDangerous: false,
    description: "Accès aux Shipment assignés à l'agent.",
  },
  "delivery:update_status": {
    code: "delivery:update_status", name: "Mettre à jour le statut de livraison",
    category: "delivery", isDangerous: false,
    description: "Modifier Shipment.status.",
  },
  "delivery:manage_agents": {
    code: "delivery:manage_agents", name: "Gérer les agents de livraison",
    category: "delivery", isDangerous: false,
    description: "Voir l'activité de tous les agents (TEAM_LEADER).",
  },
  "delivery:assign_agent": {
    code: "delivery:assign_agent", name: "Assigner un agent à une livraison",
    category: "delivery", isDangerous: false,
    description: "Affecter un Agent à un Shipment (TEAM_LEADER).",
  },

  // ── WISHLIST ─────────────────────────────────────────────
  "wishlist:read_own": {
    code: "wishlist:read_own", name: "Lire sa propre wishlist",
    category: "wishlist", isDangerous: false,
    description: "Accès en lecture à sa propre Wishlist, WishlistItem.",
  },
  "wishlist:manage_own": {
    code: "wishlist:manage_own", name: "Gérer sa propre wishlist",
    category: "wishlist", isDangerous: false,
    description: "Ajouter/supprimer des items de sa Wishlist.",
  },
  "wishlist:read_session": {
    code: "wishlist:read_session", name: "Accès wishlist de session (invité)",
    category: "wishlist", isDangerous: false,
    description: "Wishlist locale de session pour GUEST (non persistée).",
  },

  // ── PANIER ──────────────────────────────────────────────
  "cart:read_own": {
    code: "cart:read_own", name: "Lire son propre panier",
    category: "cart", isDangerous: false,
    description: "Accès en lecture à son propre Cart, CartItem.",
  },
  "cart:manage_own": {
    code: "cart:manage_own", name: "Gérer son propre panier",
    category: "cart", isDangerous: false,
    description: "Ajouter/modifier/supprimer ses CartItem.",
  },
  "cart:read_customer": {
    code: "cart:read_customer", name: "Lire le panier d'un client",
    category: "cart", isDangerous: false,
    description: "Lire le Cart d'un client en attente de livraison (AGENT, TEAM_LEADER).",
  },
  "cart:read_all": {
    code: "cart:read_all", name: "Lire tous les paniers",
    category: "cart", isDangerous: false,
    description: "Accès en lecture à tous les Cart (admin).",
  },
  "cart:manage_abandoned": {
    code: "cart:manage_abandoned", name: "Gérer les paniers abandonnés",
    category: "cart", isDangerous: false,
    description: "Accès à AbandonedCart.",
  },

  // ── AVIS / REVIEWS ──────────────────────────────────────
  "reviews:read": {
    code: "reviews:read", name: "Lire les avis",
    category: "reviews", isDangerous: false,
    description: "Accès en lecture aux Review.",
  },
  "reviews:create": {
    code: "reviews:create", name: "Poster un avis",
    category: "reviews", isDangerous: false,
    description: "Créer un Review (utilisateur ayant acheté le produit).",
  },
  "reviews:moderate": {
    code: "reviews:moderate", name: "Modérer les avis",
    category: "reviews", isDangerous: false,
    description: "Supprimer ou masquer des Review.",
  },

  // ── MÉDIAS ───────────────────────────────────────────────
  "media:upload": {
    code: "media:upload", name: "Uploader des médias",
    category: "media", isDangerous: false,
    description: "Créer des Media (images, fichiers).",
  },
  "media:delete_own": {
    code: "media:delete_own", name: "Supprimer ses propres médias",
    category: "media", isDangerous: false,
    description: "Supprimer ses propres Media.",
  },
  "media:delete_any": {
    code: "media:delete_any", name: "Supprimer n'importe quel média",
    category: "media", isDangerous: true,
    description: "Supprimer n'importe quel Media.",
  },

  // ── ANALYTICS ────────────────────────────────────────────
  "analytics:read_own": {
    code: "analytics:read_own", name: "Lire ses propres analytics",
    category: "analytics", isDangerous: false,
    description: "Accès à ses propres SearchAnalytics, Dashboard.",
  },
  "analytics:read_all": {
    code: "analytics:read_all", name: "Lire toutes les analytics",
    category: "analytics", isDangerous: false,
    description: "Accès à tous les SearchAnalytics, Dashboard, ProductView.",
  },
  "analytics:manage_dashboards": {
    code: "analytics:manage_dashboards", name: "Gérer les dashboards",
    category: "analytics", isDangerous: false,
    description: "CRUD sur Dashboard.",
  },

  // ── NOTIFICATIONS ────────────────────────────────────────
  "notifications:read_own": {
    code: "notifications:read_own", name: "Lire ses propres notifications",
    category: "notifications", isDangerous: false,
    description: "Accès à ses propres Notification.",
  },
  "notifications:manage_all": {
    code: "notifications:manage_all", name: "Gérer toutes les notifications",
    category: "notifications", isDangerous: false,
    description: "Envoyer des Notification à n'importe quel utilisateur.",
  },

  // ── CONFIGURATION MÉTIER ─────────────────────────────────
  "config:privacy_policy": {
    code: "config:privacy_policy", name: "Gérer la politique de confidentialité",
    category: "config", isDangerous: false,
    description: "Accès à ContentPage (CGU, CGV, Politique de confidentialité).",
  },
  "config:newsletter": {
    code: "config:newsletter", name: "Gérer la newsletter",
    category: "config", isDangerous: false,
    description: "CRUD sur NewsletterSubscriber.",
  },
  "config:manage_banners": {
    code: "config:manage_banners", name: "Gérer les bannières",
    category: "config", isDangerous: false,
    description: "CRUD sur Banner.",
  },

  // ── SEO ──────────────────────────────────────────────────
  "seo:manage": {
    code: "seo:manage", name: "Gérer le SEO",
    category: "seo", isDangerous: false,
    description: "CRUD sur SeoRedirect et champs seoTitle/seoDescription.",
  },
}

// ─────────────────────────────────────────────────────────────
// MATRICE DES PERMISSIONS PAR RÔLE
// true = permission accordée, false = refusée
// ─────────────────────────────────────────────────────────────

type PermissionMatrix = Record<Role, Record<PermissionCode, boolean>>

export const PERMISSION_MATRIX: PermissionMatrix = {

  // ══════════════════════════════════════════════════════════
  //  SUPER_ADMIN — tout est à true, sans exception
  // ══════════════════════════════════════════════════════════
  SUPER_ADMIN: Object.fromEntries(
    Object.keys(PERMISSIONS).map((code) => [code, true])
  ) as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  ADMIN — tout sauf rbac:role_assign & rbac:role_config_write
  // ══════════════════════════════════════════════════════════
  ADMIN: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, true])),
    "rbac:role_assign":        false, // réservé SUPER_ADMIN
    "rbac:role_config_write":  false, // réservé SUPER_ADMIN
    "system:full_access":      false,
  } as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  MANAGER — finance, lecture globale commandes/produits
  // ══════════════════════════════════════════════════════════
  MANAGER: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, false])),
    // Système
    "system:config_read":           true,
    "system:audit_read":            true,
    "security:approvals_decide":    true,
    "system:exchange_rate_write":   true,
    // Produits (lecture)
    "products:read":                true,
    "products:read_all":            true,
    "products:manage_pricing":      true,
    // Catalogue (lecture)
    "catalog:read":                 true,
    // Commandes (lecture)
    "orders:read_all":              true,
    "orders:read_invoices":         true,
    "orders:manage_invoices":       true,
    // Paiements
    "payments:read":                true,
    "payments:manage_billing_methods": true,
    // Finance
    "finance:read_reports":         true,
    "finance:manage_taxes":         true,
    "finance:manage_coupons":       true,
    "finance:manage_gift_cards":    true,
    // Inventaire (lecture)
    "inventory:read":               true,
    // Analytics
    "analytics:read_all":           true,
    "analytics:manage_dashboards":  true,
    // Notifications
    "notifications:read_own":       true,
    // Profil propre
    "users:read_own":               true,
    "users:update_own":             true,
    "auth:manage_own_session":      true,
    "auth:manage_own_2fa":          true,
    "analytics:read_own":           true,
  } as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  SUPERVISOR — retours, remboursements, lecture commandes
  // ══════════════════════════════════════════════════════════
  SUPERVISOR: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, false])),
    // Profil propre
    "users:read_own":               true,
    "users:update_own":             true,
    "auth:manage_own_session":      true,
    "auth:manage_own_2fa":          true,
    "analytics:read_own":           true,
    "notifications:read_own":       true,
    // Produits (lecture)
    "products:read":                true,
    "products:read_all":            true,
    // Commandes (lecture + statut)
    "orders:read_all":              true,
    "orders:update_status":         true,
    "orders:read_invoices":         true,
    // Retours & remboursements
    "returns:read":                 true,
    "returns:manage":               true,
    "returns:process_refund":       true,
    "security:approvals_decide":    true,
    // Paiements (lecture)
    "payments:read":                true,
  } as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  TEAM_LEADER — gestion agents + clients en livraison
  // ══════════════════════════════════════════════════════════
  TEAM_LEADER: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, false])),
    // Profil propre
    "users:read_own":               true,
    "users:update_own":             true,
    "auth:manage_own_session":      true,
    "auth:manage_own_2fa":          true,
    "analytics:read_own":           true,
    "notifications:read_own":       true,
    // Clients en attente de livraison
    "users:read_pending_delivery":  true,
    "users:read_addresses":         true,
    "cart:read_customer":           true,
    // Commandes (lecture + mise à jour statut)
    "orders:read_assigned":         true,
    "orders:update_status":         true,
    "orders:manage_shipping":       true,
    // Livraison
    "delivery:read_assigned":       true,
    "delivery:update_status":       true,
    "delivery:manage_agents":       true,
    "delivery:assign_agent":        true,
    // Produits (lecture)
    "products:read":                true,
    "catalog:read":                 true,
  } as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  AGENT — livraison, profil propre, clients assignés
  // ══════════════════════════════════════════════════════════
  AGENT: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, false])),
    // Profil propre
    "users:read_own":               true,
    "users:update_own":             true,
    "auth:manage_own_session":      true,
    "auth:manage_own_2fa":          true,
    "analytics:read_own":           true,
    "notifications:read_own":       true,
    // Clients en attente de livraison
    "users:read_pending_delivery":  true,
    "users:read_addresses":         true,
    "cart:read_customer":           true,
    // Commandes assignées
    "orders:read_assigned":         true,
    "orders:update_status":         true,
    // Livraison
    "delivery:read_assigned":       true,
    "delivery:update_status":       true,
    // Produits (lecture)
    "products:read":                true,
    "catalog:read":                 true,
  } as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  USER — compte connecté, usage e-commerce standard
  // ══════════════════════════════════════════════════════════
  USER: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, false])),
    // Profil propre
    "users:read_own":               true,
    "users:update_own":             true,
    "users:manage_addresses_own":   true,
    "auth:manage_own_session":      true,
    "auth:manage_own_2fa":          true,
    "analytics:read_own":           true,
    "notifications:read_own":       true,
    // Produits
    "products:read":                true,
    "catalog:read":                 true,
    "reviews:read":                 true,
    "reviews:create":               true,
    // Wishlist
    "wishlist:read_own":            true,
    "wishlist:manage_own":          true,
    // Panier
    "cart:read_own":                true,
    "cart:manage_own":              true,
    // Commandes
    "orders:create":                true,
    "orders:read_own":              true,
    // Médias
    "media:upload":                 true,
    "media:delete_own":             true,
  } as Record<PermissionCode, boolean>,

  // ══════════════════════════════════════════════════════════
  //  GUEST — non connecté, lecture seule
  // ══════════════════════════════════════════════════════════
  GUEST: {
    ...Object.fromEntries(Object.keys(PERMISSIONS).map((c) => [c, false])),
    "products:read":                true,
    "catalog:read":                 true,
    "reviews:read":                 true,
    "wishlist:read_session":        true,
  } as Record<PermissionCode, boolean>,
}

// ─────────────────────────────────────────────────────────────
// RESTRICTIONS PAR RÔLE
// true = restriction active (interdit)
// ─────────────────────────────────────────────────────────────

export type RestrictionCode =
  | "cannot_assign_roles"
  | "cannot_delete_super_admin"
  | "cannot_delete_admin"
  | "cannot_access_finance"
  | "cannot_access_other_users_data"
  | "cannot_view_all_orders"
  | "cannot_modify_published_product"
  | "cannot_access_payment_details"
  | "cannot_access_staff_dashboard"
  | "cannot_purchase"
  | "cannot_post_review"
  | "cannot_manage_own_cart"
  | "read_only_assigned_orders"
  | "read_only_assigned_deliveries"
  | "cannot_view_finance_reports"
  | "rate_limited_api"

export type RestrictionMatrix = Record<Role, Record<RestrictionCode, boolean>>

export const RESTRICTION_MATRIX: RestrictionMatrix = {
  SUPER_ADMIN: {
    cannot_assign_roles:              false,
    cannot_delete_super_admin:        false,
    cannot_delete_admin:              false,
    cannot_access_finance:            false,
    cannot_access_other_users_data:   false,
    cannot_view_all_orders:           false,
    cannot_modify_published_product:  false,
    cannot_access_payment_details:    false,
    cannot_access_staff_dashboard:    false,
    cannot_purchase:                  false,
    cannot_post_review:               false,
    cannot_manage_own_cart:           false,
    read_only_assigned_orders:        false,
    read_only_assigned_deliveries:    false,
    cannot_view_finance_reports:      false,
    rate_limited_api:                 false,
  },
  ADMIN: {
    cannot_assign_roles:              true,  // seul SUPER_ADMIN peut assigner
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            false,
    cannot_access_other_users_data:   false,
    cannot_view_all_orders:           false,
    cannot_modify_published_product:  false,
    cannot_access_payment_details:    false,
    cannot_access_staff_dashboard:    false,
    cannot_purchase:                  false,
    cannot_post_review:               false,
    cannot_manage_own_cart:           false,
    read_only_assigned_orders:        false,
    read_only_assigned_deliveries:    false,
    cannot_view_finance_reports:      false,
    rate_limited_api:                 false,
  },
  MANAGER: {
    cannot_assign_roles:              true,
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            false,
    cannot_access_other_users_data:   true,  // lecture seule globale users
    cannot_view_all_orders:           false,
    cannot_modify_published_product:  true,
    cannot_access_payment_details:    false,
    cannot_access_staff_dashboard:    false,
    cannot_purchase:                  true,
    cannot_post_review:               true,
    cannot_manage_own_cart:           true,
    read_only_assigned_orders:        false,
    read_only_assigned_deliveries:    true,
    cannot_view_finance_reports:      false,
    rate_limited_api:                 false,
  },
  SUPERVISOR: {
    cannot_assign_roles:              true,
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            true,  // pas d'accès finance directe
    cannot_access_other_users_data:   true,
    cannot_view_all_orders:           false,
    cannot_modify_published_product:  true,
    cannot_access_payment_details:    false,
    cannot_access_staff_dashboard:    false,
    cannot_purchase:                  true,
    cannot_post_review:               true,
    cannot_manage_own_cart:           true,
    read_only_assigned_orders:        false,
    read_only_assigned_deliveries:    true,
    cannot_view_finance_reports:      true,
    rate_limited_api:                 false,
  },
  TEAM_LEADER: {
    cannot_assign_roles:              true,
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            true,
    cannot_access_other_users_data:   true,  // seulement clients en livraison
    cannot_view_all_orders:           true,  // seulement commandes assignées/équipe
    cannot_modify_published_product:  true,
    cannot_access_payment_details:    true,
    cannot_access_staff_dashboard:    false,
    cannot_purchase:                  true,
    cannot_post_review:               true,
    cannot_manage_own_cart:           true,
    read_only_assigned_orders:        true,
    read_only_assigned_deliveries:    false,
    cannot_view_finance_reports:      true,
    rate_limited_api:                 false,
  },
  AGENT: {
    cannot_assign_roles:              true,
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            true,
    cannot_access_other_users_data:   true,  // seulement clients assignés
    cannot_view_all_orders:           true,
    cannot_modify_published_product:  true,
    cannot_access_payment_details:    true,
    cannot_access_staff_dashboard:    false,
    cannot_purchase:                  true,
    cannot_post_review:               true,
    cannot_manage_own_cart:           true,
    read_only_assigned_orders:        true,
    read_only_assigned_deliveries:    true,
    cannot_view_finance_reports:      true,
    rate_limited_api:                 false,
  },
  USER: {
    cannot_assign_roles:              true,
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            true,
    cannot_access_other_users_data:   true,
    cannot_view_all_orders:           true,
    cannot_modify_published_product:  true,
    cannot_access_payment_details:    true,
    cannot_access_staff_dashboard:    true,
    cannot_purchase:                  false,
    cannot_post_review:               false,
    cannot_manage_own_cart:           false,
    read_only_assigned_orders:        false,
    read_only_assigned_deliveries:    true,
    cannot_view_finance_reports:      true,
    rate_limited_api:                 true,
  },
  GUEST: {
    cannot_assign_roles:              true,
    cannot_delete_super_admin:        true,
    cannot_delete_admin:              true,
    cannot_access_finance:            true,
    cannot_access_other_users_data:   true,
    cannot_view_all_orders:           true,
    cannot_modify_published_product:  true,
    cannot_access_payment_details:    true,
    cannot_access_staff_dashboard:    true,
    cannot_purchase:                  true,  // doit se connecter
    cannot_post_review:               true,
    cannot_manage_own_cart:           true,  // panier de session uniquement
    read_only_assigned_orders:        true,
    read_only_assigned_deliveries:    true,
    cannot_view_finance_reports:      true,
    rate_limited_api:                 true,
  },
}

// ─────────────────────────────────────────────────────────────
// FONCTIONS D'USAGE
// ─────────────────────────────────────────────────────────────

/**
 * Vérifie si un rôle possède une permission donnée.
 * Prend en compte les overrides éventuels (passés en paramètre).
 */
export function hasPermission(
  role: Role,
  code: PermissionCode,
  overrides?: Partial<Record<PermissionCode, boolean>>,
): boolean {
  const override = overrides?.[code]
  if (override !== undefined) return override
  return PERMISSION_MATRIX[role]?.[code] ?? false
}

/**
 * Vérifie si une restriction est active pour un rôle.
 */
export function hasRestriction(
  role: Role,
  code: RestrictionCode,
): boolean {
  return RESTRICTION_MATRIX[role]?.[code] ?? true
}

/**
 * Retourne toutes les permissions accordées à un rôle.
 */
export function getGrantedPermissions(
  role: Role,
  overrides?: Partial<Record<PermissionCode, boolean>>,
): PermissionCode[] {
  const base = PERMISSION_MATRIX[role]
  const merged = { ...base, ...overrides }
  return Object.entries(merged)
    .filter(([, granted]) => granted)
    .map(([code]) => code)
}

/**
 * Retourne toutes les restrictions actives pour un rôle.
 */
export function getActiveRestrictions(role: Role): RestrictionCode[] {
  return (Object.entries(RESTRICTION_MATRIX[role]) as [RestrictionCode, boolean][])
    .filter(([, active]) => active)
    .map(([code]) => code)
}

/**
 * Retourne les permissions d'une catégorie donnée pour un rôle.
 */
export function getPermissionsByCategory(
  role: Role,
  category: PermissionCategory,
): PermissionDef[] {
  return Object.values(PERMISSIONS)
    .filter((p) => p.category === category && hasPermission(role, p.code))
}

/**
 * Vérifie si un rôle peut accéder à une ressource par son niveau minimum requis.
 */
export function meetsMinRoleLevel(role: Role, minLevel: number): boolean {
  return ROLE_LEVELS[role] <= minLevel
}
