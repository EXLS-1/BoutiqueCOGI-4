// lib/utils/currency.ts

import type { Models } from "@/prisma/contract";

export type CurrencyCode = Models.public_Product["currency"];
export const CURRENCY_CODES = ["USD", "CDF"] as const satisfies readonly CurrencyCode[];

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  usdToCdfRate: number,
): number {
  if (from === to) return amount;
  if (!Number.isFinite(usdToCdfRate) || usdToCdfRate <= 0) return amount;
  return from === "USD" ? amount * usdToCdfRate : amount / usdToCdfRate;
}

const DEFAULT_DECIMALS: Record<CurrencyCode, number> = {
  USD: 2,
  CDF: 0,
};

interface FormatCurrencyOptions {
  currency?: CurrencyCode;
  locale?: string;
}

/**
 * Arrondit de façon déterministe un montant financier à N décimales.
 * Évite les dérives d'arrondis IEEE 754.
 */
export function roundToFinancial(amount: number, decimals: number = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((amount + Number.EPSILON) * factor) / factor;
}

/**
 * Détermine le nombre de décimales par défaut selon la devise.
 * - CDF : 0 décimale (pas de centimes en caisse)
 * - USD : 2 décimales
 */
function getDefaultDecimals(currency: CurrencyCode): number {
  return DEFAULT_DECIMALS[currency];
}

/**
 * Formate un montant en devise locale de manière stricte.
 */
export function formatCurrency(
  amount: number,
  options: FormatCurrencyOptions = {}
): string {
  const { currency = "USD", locale = "fr-CD" } = options;

  const decimals = getDefaultDecimals(currency);
  const safeAmount = roundToFinancial(amount, decimals);

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safeAmount);
  } catch {
    // Fallback de sécurité si le moteur JS ne supporte pas la locale/devise
    return `${safeAmount.toFixed(decimals)} ${currency}`;
  }
}
