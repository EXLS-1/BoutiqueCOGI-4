import { NextResponse } from "next/server";
import { processAuditOutbox } from "@/server/service/audit-outbox-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const configuredSecret = process.env.AUDIT_PROCESSOR_SECRET;
  const suppliedSecret = request.headers.get("x-audit-worker-secret");

  if (
    !configuredSecret ||
    !suppliedSecret ||
    suppliedSecret !== configuredSecret
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await processAuditOutbox({ limit: 50 });
  return NextResponse.json(result);
}
