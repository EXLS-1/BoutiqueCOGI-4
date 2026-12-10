# Authentication and sensitive-action controls

## Responsibility boundaries

- Clerk authenticates the account and supplies the signed session claim used to
  verify the second factor. The application does not trust a client-side
  `twoFactorEnabled` value.
- The database remains authoritative for the user's active state, canonical
  role, permission and restrictions.
- Server-side protected pages and Server Actions require Clerk's second-factor
  claim for role levels 1–6. Sensitive mutations additionally check the
  caller's permission and their individual PIN in the same request.

## Clerk setup

1. Enable the required second-factor methods and sign-in policy in the Clerk
   Dashboard for this application.
2. Ensure every level 1–6 account has enrolled a supported second factor.
3. Test that Clerk issues a session with a completed second factor before
   granting access to a privileged role. The server checks Clerk's signed
   `sessionClaims.fva[1]`; missing, null or invalid values fail closed.

The application cannot change Clerk Dashboard policy. If the policy or
enrollment is missing, privileged pages and actions remain blocked; the user
must complete Clerk's sign-in challenge before retrying.

## Individual step-up PIN

Each user sets or changes their own PIN at `/profile/security/pin`. It is stored
as a salted scrypt hash in `UserSecurity.adminPinHash`; the PIN itself is never
stored or written to audit logs. PINs must be 8–64 printable ASCII characters
and contain at least one letter or digit and one punctuation character.

Each sensitive action requires the PIN in that action's request. The server
rechecks the current value, applies a Redis sliding-window limit of five
attempts per user per 15 minutes, and denies the action if Redis is unavailable.
There is no reusable PIN session or browser cookie. A user must configure a PIN
before an action protected by step-up can succeed; changing a configured PIN
requires the current PIN. The PIN cannot be disabled from the application.

The former shared `ADMIN_PIN` / `ADMIN_PIN_ENABLED` environment settings are no
longer used. Remove them from deployment configuration after rolling out this
version. Existing users must create individual PINs; the old shared PIN is not
migrated.

## Audit and rollout

PIN verification outcomes and PIN changes are written to `AuditLog`; sensitive
RBAC and product mutations keep their own audit events. The migration
`20261210113000_audit_log_append_only.sql` blocks application-level updates and
deletes on the audit table. A database owner can still bypass or remove that
trigger, so access to database administration and backups remains a separate
control.

Apply the audit migration through the project's normal database deployment
pipeline before enabling the application changes. This implementation does not
apply migrations, modify Clerk settings or provision Redis.
