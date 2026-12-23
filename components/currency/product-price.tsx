"use client";

import { useCurrency } from "@/components/currency/currency-provider";
import { convertCurrency, formatCurrency, type CurrencyCode } from "@/lib/utils/currency";

export function ProductPrice({
  amount,
  sourceCurrency,
}: {
  amount: number | null;
  sourceCurrency: CurrencyCode;
}) {
  const { currency, usdToCdfRate } = useCurrency();
  if (amount === null) return <>Prix sur demande</>;
  if (sourceCurrency !== currency && usdToCdfRate === null) {
    return <>{formatCurrency(amount, { currency: sourceCurrency })}</>;
  }
  return <>{formatCurrency(convertCurrency(amount, sourceCurrency, currency, usdToCdfRate), { currency })}</>;
}
