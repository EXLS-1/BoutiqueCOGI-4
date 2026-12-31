import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processAuditOutbox } from "@/server/service/audit-outbox-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const configuredSecret = process.env.AUDIT_PROCESSOR_SECRET;
  const suppliedSecret = request.headers.get("x-audit-worker-secret");

  if (!configuredSecret || configuredSecret.length < 32) {
    return NextResponse.json({ error: "Audit worker is not configured" }, { status: 503 });
  }

  if (!suppliedSecret || suppliedSecret.length !== configuredSecret.length) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supplied = Buffer.from(suppliedSecret, "utf8");
  const expected = Buffer.from(configuredSecret, "utf8");
  if (!timingSafeEqual(supplied, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await processAuditOutbox({ limit: 50 });
  return NextResponse.json(result);
}
