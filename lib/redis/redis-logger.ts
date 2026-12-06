import type { RedisLogger } from "@/lib/redis/redis";

type LoggerContext = Record<string, unknown>;

interface AppLogger {
  debug(message: string, context?: LoggerContext): void;
  info(message: string, context?: LoggerContext): void;
  warn(message: string, context?: LoggerContext): void;
  error(
    message: string,
    error?: unknown,
    context?: LoggerContext,
  ): void;
}

/**
 * Adapte le contrat Redis (message, métadonnées) au logger applicatif.
 * Le Logger central prend `(message, context?: LogContext)` : `source`
 * reste un champ de contexte typé ; les bindings Redis vont dans `meta`.
 * Imports de types uniquement : aucune connexion Redis ni singleton créé ici.
 */
export function createRedisLogger(
  logger: AppLogger,
  bindings: Record<string, unknown> = {},
): RedisLogger {
  const defaults = { ...bindings };
  const toContext = (meta?: Record<string, unknown>): LoggerContext => ({
    source: "redis",
    meta: { ...defaults, ...meta },
  });

  return {
    debug: (message, meta) => logger.debug(message, toContext(meta)),
    info: (message, meta) => logger.info(message, toContext(meta)),
    warn: (message, meta) => logger.warn(message, toContext(meta)),
    error: (message, meta) => {
      const cause = meta?.error ?? meta;
      logger.error(message, cause, toContext(meta));
    },
    child: (additionalBindings) =>
      createRedisLogger(logger, {
        ...defaults,
        ...additionalBindings,
      }),
  };
}
