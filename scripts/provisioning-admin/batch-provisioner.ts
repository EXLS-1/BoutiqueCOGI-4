import { createClerkClient } from "@clerk/nextjs/server";
import { getBaseConfig } from "./config";
import { isValidEmail } from "./validation";
import { getDatabaseClient, acquireAdvisoryLock, releaseAdvisoryLock } from "./database";

type AdminRole = "SUPER_ADMIN" | "ADMIN";

function splitName(fullName: string) {
  const [firstName = "", ...lastNameParts] = fullName.split(/\s+/).filter(Boolean);
  return { firstName, lastName: lastNameParts.join(" ") };
}

export async function runProvisioning() {
  const env = getBaseConfig();
  const db = getDatabaseClient(env.databaseUrl);
  const clerk = createClerkClient({ secretKey: env.clerkSecretKey });

  try {
    await acquireAdvisoryLock(db);
    console.log("Verrou exclusif de base de donnees acquis.");

    const targets: Array<{ role: AdminRole; email?: string; password?: string; name: string }> = [
      {
        role: "SUPER_ADMIN",
        email: process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase(),
        password: process.env.SUPER_ADMIN_PASSWORD,
        name: process.env.SUPER_ADMIN_NAME?.trim() || "Super Administrateur",
      },
      {
        role: "ADMIN",
        email: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
        password: process.env.ADMIN_PASSWORD,
        name: process.env.ADMIN_NAME?.trim() || "Administrateur",
      },
    ];

    for (const target of targets) {
      const { role, email, password, name } = target;
      if (!email || !password) {
        throw new Error(`${role}_EMAIL et ${role}_PASSWORD sont requis.`);
      }
      if (!isValidEmail(email)) throw new Error(`${role}_EMAIL invalide.`);

      const roleProfiles = await db.orm.public.User
        .where({ role })
        .select("id", "email")
        .all();
      if (roleProfiles.some((profile) =>
        typeof profile.email !== "string" ||
        profile.email.trim().toLowerCase() !== email
      )) {
        throw new Error(`Un autre ${role} existe deja dans PostgreSQL.`);
      }

      const escapedEmail = email.replace(/[\\%_]/g, "\\$&");
      const profiles = await db.orm.public.User
        .where({ email: escapedEmail })
        .select("id", "email", "role", "clerkId", "name")
        .limit(2)
        .all();
      if (profiles.length > 1) throw new Error(`Doublon detecte pour ${role} en base.`);

      const profile = profiles[0];
      if (profile?.role && profile.role !== role && profile.role !== "USER") {
        throw new Error(`Conflit de role PostgreSQL pour ${role}: ${profile.role}.`);
      }

      const { data: clerkUsers } = await clerk.users.getUserList({ emailAddress: [email], limit: 2 });
      if (clerkUsers.length > 1) throw new Error(`Plusieurs comptes Clerk utilisent ${email}.`);
      if (profile?.clerkId && clerkUsers[0]?.id !== profile.clerkId) {
        throw new Error(`Le profil ${email} est deja lie a un autre compte Clerk.`);
      }

      const { firstName, lastName } = splitName(name);
      const clerkUser = clerkUsers[0] ?? await clerk.users.createUser({
        emailAddress: [email],
        password,
        firstName,
        lastName,
        publicMetadata: { role },
      });

      if (profile) {
        await db.orm.public.User.where({ id: profile.id }).update({
          clerkId: clerkUser.id,
          name: profile.name || name,
          role,
          status: "ACTIVE",
        });
      } else {
        await db.orm.public.User.create({
          clerkId: clerkUser.id,
          email,
          name,
          role,
          status: "ACTIVE",
        });
      }

      await clerk.users.updateUserMetadata(clerkUser.id, {
        publicMetadata: { ...clerkUser.publicMetadata, role },
      });
      console.log(`[${role}] compte Clerk et profil PostgreSQL synchronises: ${email}`);
    }
  } finally {
    await releaseAdvisoryLock(db);
    await db.close();
    console.log("Verrou libere et connexion fermee.");
  }
}
