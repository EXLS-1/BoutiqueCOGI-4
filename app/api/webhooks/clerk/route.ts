// app/api/webhooks/clerk/route.ts

import { NextResponse, type NextRequest } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { tryParseRole } from "@/lib/rbac/rbac";
import {
  archiveUserByClerkId,
  upsertUserFromClerk,
} from "@/lib/auth/clerk-sync";

export async function POST(req: NextRequest) {
  let evt;
  try {
    evt = await verifyWebhook(req);
  } catch {
    return NextResponse.json({ error: "Signature webhook invalide" }, { status: 400 });
  }

  if (evt.type === "user.created" || evt.type === "user.updated") {
    const data = evt.data;
    const primaryEmailObj = data.email_addresses?.find(
      (e) => e.id === data.primary_email_address_id
    );
    const primaryEmail =
      primaryEmailObj?.email_address ?? data.email_addresses?.[0]?.email_address ?? "";
    const emailVerified = primaryEmailObj?.verification?.status === "verified";

    const fullName =
      [data.first_name, data.last_name].filter(Boolean).join(" ").trim() || primaryEmail;

    const syncedUser = await upsertUserFromClerk({
      clerkId: data.id,
      email: primaryEmail,
      name: fullName,
      avatar: data.image_url ?? "",
      emailVerified,
    });

    const metaRole = tryParseRole(data.public_metadata?.role);
    if (metaRole !== syncedUser.role) {
      const client = await clerkClient();
      await client.users.updateUserMetadata(data.id, {
        publicMetadata: {
          ...data.public_metadata,
          role: syncedUser.role,
        },
      });
    }
  }

  if (evt.type === "user.deleted" && evt.data.id) {
    await archiveUserByClerkId(evt.data.id);
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
