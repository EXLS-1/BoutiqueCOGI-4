# Projet e-commerce

Mon projet est un e-commerce en Nextjs 16, Tailwindcss v4 et shadcn. J'utilise Prisma orm 8 et Supabase comme database storage. Toutes les pages doivent etre minimalists et securisées. Tous les composants doient toujours etre modulaire et re-utilisables, atomique et scalable. Toutes les logiques métiers doivent etre robustes, optimisés et peformants.

Considerer mon contract prisma comme l'unique source de verité.
Voici les huit types énumeré de "role":
native_enum Role {
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    MANAGER = "MANAGER"
    SUPERVISOR = "SUPERVISOR"
    TEAM_LEADER = "TEAM_LEADER"
    AGENT = "AGENT"
    USER = "USER"
    GUEST = "GUEST"
  }
Les "level" partent en grandissant (ordre croissant): "1" pour "SUPER_ADMIN", "2" pour "ADMIN", "3" pour "MANAGER", "4" pour "SUPERVISOR", "5" pour "TEAM_LEADER", "6" pour "AGENT", "7" pour "USER", "8" pour "GUEST".

Implementer la logique metiers complete et robuste de RBAC pour la gestion des permissions et restrictions de tous les utilisateurs connectés et non-connectés:
-lib/rbac/rbac.ts = Definir tous les "role.name", les "role.level" ainsi que leur correlation pouvant exister en y associant les fonctions d'usages
-lib/rbac/rbac_permission.ts = Determiner une liste exhaustive des Permissions (on/off) et Restrictions (on/off) base largement sur les details presents dans mon contract prisma. Sachant que principalement:
    ***SUPER_ADMIN = role unique (un seul compte), plein pouvoir sans restriction aucune, lui seul valide l'attribution d'un role à un compte et gere tous les aspects et options du projet
    *** ADMIN = role unique (un seul compte), pouvoir avec restriction , ne peut pas valider l'attribution d'un role à un compte mais gere tous les autres aspects et options du projet meme le CRUD. s'occupe egalement de la securité et de parametre d'usages (conditions de confidentialité et d'usages).
    ***MANAGER = role multiple (plusieurs compte possibles), s'occupe du fisc, de la traisorerie et de la comptabilité.
    *** SUPERVISOR = role multiple (plusieurs compte possibles), s'occupent des retours de marchandises problematiques et de remboursement
    ***TEAM_LEADER = role multiple (plusieurs compte possibles), s'occupent des agents de la livaison des marchandises et  de la vente à domicile. visibilité de son propre profil. Visibilité des profiles de users attendant la livraison ou la vente à domicile et de leurs paniers jusqu'au paiement et livraison. visibilité sur l'activité de tous les agents.
    *** AGENT = role multiple (plusieurs compte possibles), s'occupent de la livaison des marchandises et  de la vente à domicile. visibilité de son propre profil. Visibilité des profiles de users attendant la livraison ou la vente à domicile et de leurs paniers jusqu'au paiement et livraison.
    *** USER = role multiple (plusieurs compte possibles), compte connecté. visibilité de son propre profil, des produits à vendre, de sa propre selection "Wishlist", de son propre panier jusqu'au paiement et livraison.

    *** GUEST = role multiple (plusieurs compte possibles),compte non-connecté. visibilité des produits à vendre et de sa propre selection "Wishlist"

-lib/rbac/rbac-shared.ts = ajouter une logique de transfert ou partage temporaire de permissions entre quelques roles excepté "SUPER_ADMIN"
