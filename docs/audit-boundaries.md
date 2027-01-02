# Audit et AuditLog

## Définitions

Un **audit** est une activité d’assurance délimitée dans le temps. Il possède
un responsable, un périmètre, des critères, des sources de preuve, une période,
des constats, une conclusion et un rapport ou plan de remédiation. Ses preuves
peuvent inclure les AuditLog applicatifs, les journaux d’identité,
d’infrastructure et réseau, ainsi que des snapshots des configurations
attendues et observées.

Un **AuditLog** est un événement structuré émis par une application ou un
système. Il répond à « qui a fait quoi, sur quelle ressource, quand, depuis quel
contexte et avec quel résultat ? ». Il sert de preuve dans un audit; il ne
constitue pas l’audit lui-même.

| Critère | Audit | AuditLog |
| --- | --- | --- |
| Nature | Revue, enquête ou conformité | Événement technique structuré |
| Temporalité | Période ou incident défini | Flux continu |
| Acteur | Auditeur, équipe sécurité ou outil d’analyse | Utilisateur, service, webhook ou système |
| Sortie | Périmètre, preuves, constats, conclusion, remédiation | Événement horodaté et métadonnées d’intégrité |
| Évolution | Le processus et les constats évoluent; ces changements sont journalisés | Append-only; une correction est un nouvel événement |

## Frontière actuelle du projet

`public.audit_log` est le journal des événements applicatifs. `AuditOutbox`
est une file de livraison, pas une preuve déjà inscrite. `AuditChainHead`,
`AuditIntegrityCheck` et `AuditArchiveBatch` servent à l’intégrité et à
l’archivage du journal. `AuditEventType` gouverne les types d’événements. Les
approbations et incidents de sécurité sont des workflows voisins; ils ne
représentent pas une mission d’audit.

Le projet ne possède actuellement pas de modèle de mission d’audit, de preuve
ou de constat. L’écran qui lit `AuditLog` doit donc s’appeler et se présenter
comme un lecteur de journal. Ses compteurs ne signifient pas « audits réalisés »
et ne constituent pas des conclusions de conformité.

## Flux d’écriture des événements

1. Le code applicatif prépare un événement typé avec un identifiant stable et
   un snapshot d’acteur minimisé. `actorId` désigne l’initiateur; `userId`
   désigne le compte concerné. La lecture historique ne dépend pas d’un JOIN
   vers un compte vivant.
2. Les secrets et données personnelles non nécessaires sont masqués avant
   persistance. L’outbox est écrite dans la transaction métier quand
   l’atomicité est requise. Les journaux de télémétrie tolérants aux pertes
   peuvent utiliser une insertion hors transaction, avec échec visible dans
   la supervision.
3. Une implémentation de worker (appelable par plusieurs invocateurs
   authentifiés) réclame des lignes avec un bail borné et `SKIP LOCKED`, écrit
   l’événement et avance la tête de chaîne dans une transaction, puis marque
   l’outbox comme traitée. Les reprises gardent le même ID afin qu’un crash ne
   crée pas de doublon.
4. Les lecteurs filtrent et paginent en base, vérifient la permission
   `system:audit_read` et n’exposent que les champs nécessaires à la revue.

## Intégrité et conservation

La migration Supabase
`20261210113000_audit_log_append_only.sql` installe un trigger qui refuse les
`UPDATE` et `DELETE` ordinaires. Il faut confirmer que cette migration est
appliquée dans chaque environnement. Elle ne protège pas contre un propriétaire
de base capable de désactiver le trigger ou de réécrire la table. Une preuve
plus forte demande des privilèges séparés pour l’écriture et la lecture ainsi
que des exports signés périodiques vers un stockage write-once indépendant.
Une chaîne de hachage ne détecte une modification que si le hash canonique
couvre l’événement persisté, le flux, la séquence et le hash précédent; le
contrôleur d’intégrité doit recalculer ces mêmes octets et vérifier la
continuité des séquences. Une chaîne conservée dans la même base est
tamper-evident, pas tamper-proof.

La rétention est une décision d’archivage gouvernée, pas une action de
suppression depuis l’interface. Archivage et purge exigent une politique, les
approbations prévues, une archive vérifiée et leurs propres AuditLog. Réduire
les IP, user-agents et diffs au minimum : ils peuvent contenir des données
personnelles ou des secrets.

## Règles de vocabulaire

- Employer **mission d’audit**, **constat d’audit** et **rapport d’audit** pour
  le processus d’assurance.
- Employer **événement d’audit** ou **entrée AuditLog** pour une action
  enregistrée.
- Employer **événement d’outbox** uniquement pour une livraison en attente,
  pas encore nécessairement matérialisée dans `AuditLog`.
- Employer **contrôle d’intégrité** pour la vérification de chaîne; ce n’est
  pas un rapport d’audit.
