import { db } from '@/prisma/db';

export interface RedisLike {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
}

export async function evaluateBruteForce(
  redis: RedisLike,
  params: { email: string; ipAddress: string; traceId?: string },
) {
  const key = `sec:bf:${params.ipAddress}:${params.email.toLowerCase()}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 300); // fenêtre de 5 minutes
  }

  if (count < 5) return { triggered: false, count };

  const rule = await db.securityRule.findUnique({
    where: { name: 'BRUTE_FORCE_DETECTION' },
  });
  if (!rule || !rule.enabled) return { triggered: false, count };

  const existingOpen = await prisma.securityAlert.findFirst({
    where: {
      ruleId: rule.id,
      ipAddress: params.ipAddress,
      status: { in: ['OPEN', 'ACKNOWLEDGED'] },
    },
  });

  if (existingOpen) return { triggered: true, alertId: existingOpen.id, count };

  const alert = await db.securityAlert.create({
    data: {
      ruleId: rule.id,
      status: 'OPEN',
      severity: rule.severity,
      title: `Tentatives de connexion répétées (${params.email})`,
      description: `${count} échecs détectés en 5 minutes depuis ${params.ipAddress}.`,
      ipAddress: params.ipAddress,
      traceId: params.traceId ?? null,
      evidence: { email: params.email, attempts: count },
    },
  });

  return { triggered: true, alertId: alert.id, count };
}
