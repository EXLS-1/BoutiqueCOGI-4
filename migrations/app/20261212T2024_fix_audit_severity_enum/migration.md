Apply MFA de-ACTIVATION


Le service MFA (Clerk 2FA) doit etre désactivé temporairement derrière un interrupteur centralisé et réversible :

Modifications
clerk-mfa.ts : ajout de isClerkMfaEnabled() (retourne process.env.CLERK_MFA_ENABLED === "true", donc false par défaut pour le moment).
server.ts, server.ts, server.ts : is2FAVerified est considéré valide lorsque !isClerkMfaEnabled(), et les gardes guardAuth() / actionRequireAuth() n'exigent plus le second facteur tant que isClerkMfaEnabled() est false.
layout.tsx : la vérification 2fa_required dans app/(protected)/layout.tsx n'est appliquée que si isClerkMfaEnabled().
server-auth.ts : le retour mfa_required dans resolveAdminRoleActor() n'est déclenché que si isClerkMfaEnabled().
layout.tsx et page.tsx : les redirections /roles/admin/security/verify-2fa et /auth/verify-2fa ne s'exécutent que si isClerkMfaEnabled().
clerk-mfa.test.ts : ajout du test vérifiant isClerkMfaEnabled().
Pour réactiver plus tard

Il suffira de définir CLERK_MFA_ENABLED=true dans les variables d'environnement (.env / .env.local).

Vérifications
.\node_modules\.bin\tsx.cmd --test lib/auth/clerk-mfa.test.ts : 3/3 tests passés (exit code 0).
.\node_modules\.bin\eslint.cmd sur les 7 fichiers modifiés : 0 erreur, 0 avertissement (exit code 0).