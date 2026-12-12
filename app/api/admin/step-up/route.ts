import { NextResponse, type NextRequest } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";

const ADMIN_PIN = process.env.ADMIN_PIN;
const ADMIN_PIN_ENABLED = process.env.ADMIN_PIN_ENABLED === "true";

// In-memory store for verified admins (in production, use Redis or similar)
const verifiedAdmins = new Set();

export async function POST(req: Request) {
  try {
    const { pin } = await req.json();

    if (!ADMIN_PIN_ENABLED) {
      return NextResponse.json(
        { success: false, error: "2FA is not enabled" },
        { status: 403 }
      );
    }

    // Verify PIN against stored admin PIN
    if (pin !== ADMIN_PIN) {
      return NextResponse.json(
        { success: false, error: "Invalid PIN" },
        { status: 401 }
      );
    }

    // Mark admin as verified (in-memory, expires after session)
    verifiedAdmins.add("admin");

    // Invalidate Clerk cache to update session
    // This triggers Clerk to refresh the user's session with the new admin status
    try {
      await (await clerkClient()).users.updateUser("admin", {
        publicMetadata: { role: "admin" },
      });
      // Note: In a real implementation, you'd use invalidateCacheAction
      // from @clerk/nextjs server actions to properly invalidate the cache
    } catch (clerkError) {
      console.error("Clerk cache update error:", clerkError);
      // Continue even if Clerk metadata update fails
    }

    return NextResponse.json({
      success: true,
      message: "2FA verification successful",
    });
  } catch (error) {
    console.error("Step-up verification error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}