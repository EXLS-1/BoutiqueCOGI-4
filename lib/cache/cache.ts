import { getRedisClient, isRedisConfigured } from "@/lib/redis/redis";

export type CacheOptions = {
  ttlSeconds?: number;
  /** Shared promise deduplication window for concurrent misses. */
  dedupe?: boolean;
};

const DEFAULT_TTL_SECONDS = 60;
const MAX_KEY_LENGTH = 512;
const inFlight = new Map<string, Promise<unknown>>();

function assertCacheKey(key: string): void {
  if (typeof key !== "string" || key.trim().length === 0) {
    throw new TypeError("Cache key must be a non-empty string");
  }
  if (key.length > MAX_KEY_LENGTH || /[\r\n]/.test(key)) {
    throw new RangeError(`Cache key must be <= ${MAX_KEY_LENGTH} characters and contain no newlines`);
  }
}

function assertTtl(ttlSeconds: number): void {
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds <= 0) {
    throw new RangeError("Cache TTL must be a positive integer");
  }
}

async function readThrough<T>(key: string, factory: () => Promise<T>, ttlSeconds: number): Promise<T> {
  if (!isRedisConfigured()) return factory();

  let redisReady = false;
  try {
    const redis = getRedisClient();
    await redis.connect();
    redisReady = redis.isHealthy();
    if (redisReady) {
      const cached = await redis.get<T>(key);
      if (cached !== null) return cached;
    }
  } catch {
    // Redis is an optimization. The source of truth remains the factory.
  }

  const value = await factory();
  if (redisReady) {
    try {
      await getRedisClient().set(key, value, { ttlSeconds });
    } catch {
      // A failed write must not hide a successful source response.
    }
  }
  return value;
}

/** Read-through cache with Redis fallback and in-process stampede protection. */
export async function getOrSetCache<T>(
  key: string,
  factory: () => Promise<T>,
  options: CacheOptions = {},
): Promise<T> {
  assertCacheKey(key);
  if (typeof factory !== "function") throw new TypeError("Cache factory must be a function");

  const ttlSeconds = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  assertTtl(ttlSeconds);
  if (options.dedupe === false) return readThrough(key, factory, ttlSeconds);

  const existing = inFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const pending = readThrough(key, factory, ttlSeconds);
  inFlight.set(key, pending);
  try {
    return await pending;
  } finally {
    if (inFlight.get(key) === pending) inFlight.delete(key);
  }
}

/** Best-effort invalidation of one or more keys. */
export async function invalidateCache(key: string | readonly string[]): Promise<void> {
  const keys = Array.isArray(key) ? [...key] : [key];
  keys.forEach(assertCacheKey);
  if (!isRedisConfigured() || keys.length === 0) return;
  try {
    const redis = getRedisClient();
    await redis.connect();
    if (redis.isHealthy()) await Promise.all(keys.map((item) => redis.del(item)));
  } catch {
    // TTL remains the final safety net when invalidation is unavailable.
  }
}

/** Invalidate a known set of keys and return without making Redis a hard dependency. */
export async function invalidateCacheNamespace(keys: readonly string[]): Promise<void> {
  await invalidateCache(keys);
}

export function clearCacheDedupeState(): void {
  inFlight.clear();
}