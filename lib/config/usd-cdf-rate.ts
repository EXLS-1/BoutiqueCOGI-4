export type AppConfigRateRecord = {
  usdToCdfRate: unknown;
} | null | undefined;

export interface UsdToCdfRateLoaderOptions {
  fetchConfig: () => Promise<AppConfigRateRecord>;
  ttlMs?: number;
  errorBackoffMs?: number;
  timeoutMs?: number;
  now?: () => number;
  rethrow?: (error: unknown) => void;
  onError?: (error: unknown) => void;
}

export function parsePositiveRate(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

/**
 * Crée un chargeur résilient du taux USD -> CDF avec cache en mémoire,
 * déduplication des requêtes concurrentes et délai maximal borné.
 */
export function createUsdToCdfRateLoader({
  fetchConfig,
  ttlMs = 60_000,
  errorBackoffMs = 10_000,
  timeoutMs = 4_000,
  now = () => Date.now(),
  rethrow,
  onError,
}: UsdToCdfRateLoaderOptions): () => Promise<number | null> {
  let cachedRate: number | null = null;
  let cacheExpiresAt = 0;
  let inFlight: Promise<number | null> | null = null;

  return async function getUsdToCdfRate(): Promise<number | null> {
    const currentTime = now();
    if (currentTime < cacheExpiresAt) {
      return cachedRate;
    }

    if (inFlight) {
      return inFlight;
    }

    const runFetch = async (): Promise<number | null> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const queryPromise = fetchConfig().then(
        (config) => ({ ok: true as const, rate: parsePositiveRate(config?.usdToCdfRate) }),
        (error: unknown) => ({ ok: false as const, error }),
      );

      const timeoutPromise = new Promise<{ ok: false; error: Error }>((resolve) => {
        timer = setTimeout(() => {
          resolve({
            ok: false,
            error: new Error(`AppConfig lookup timed out after ${timeoutMs}ms`),
          });
        }, timeoutMs);
      });

      try {
        const result = await Promise.race([queryPromise, timeoutPromise]);
        if (result.ok) {
          cachedRate = result.rate;
          cacheExpiresAt = now() + ttlMs;
          return result.rate;
        }

        rethrow?.(result.error);
        onError?.(result.error);
        cachedRate = null;
        cacheExpiresAt = now() + errorBackoffMs;
        return null;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    };

    inFlight = runFetch().finally(() => {
      inFlight = null;
    });

    return inFlight;
  };
}
