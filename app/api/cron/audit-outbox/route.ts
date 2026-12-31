import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { processAuditOutboxBatch } from '@/lib/security/audit/outbox/outbox.processor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function isAuthorizedCron(authHeader: string | null, secret: string | undefined): boolean {
  if (!secret || !authHeader) return false;
  const expected = `Bearer ${secret}`;
  const actualBuf = Buffer.from(authHeader);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

async function handleCron(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!isAuthorizedCron(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const workerId = `vercel-cron:${process.env.VERCEL_REGION ?? 'local'}:${Date.now()}`;
  const startedAt = Date.now();

  try {
    const result = await processAuditOutboxBatch(workerId, 25);
    return NextResponse.json(
      {
        ok: true,
        workerId,
        durationMs: Date.now() - startedAt,
        ...result,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error('[GET /api/cron/audit-outbox]', error);
    return NextResponse.json(
      { ok: false, error: 'OUTBOX_PROCESSING_FAILED' },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
