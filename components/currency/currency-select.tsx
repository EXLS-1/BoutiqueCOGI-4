// components/currency/currency-select.tsx

"use client";

import { CURRENCY_CODES } from "@/lib/utils/currency";
import { useCurrency } from "@/components/currency/currency-provider";

export function CurrencySelect() {
  const { currency, setCurrency } = useCurrency();
  return (
    <label className="flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
      <span className="sr-only">Devise d’affichage</span>
      <select
        aria-label="Devise d’affichage"
        value={currency}
        onChange={(event) => setCurrency(event.target.value as (typeof CURRENCY_CODES)[number])}
        className="h-8 rounded-md border border-cyan-300 bg-cyan-100 px-2 text-xs font-semibold text-cyan-400 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <option value="CDF">CDF</option>
        <option value="USD">USD</option>
      </select>
    </label>
  );
}
