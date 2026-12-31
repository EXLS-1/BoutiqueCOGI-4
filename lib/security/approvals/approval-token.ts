import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export function generateApprovalToken() {
  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = hashApprovalToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashApprovalToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function verifyApprovalToken(rawToken: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashApprovalToken(rawToken), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
