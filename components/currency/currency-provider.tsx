"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/utils/currency";

const CurrencyContext = createContext<{
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  usdToCdfRate: number | null;
} | null>(null);

export function CurrencyProvider({
  children,
  usdToCdfRate,
}: {
  children: React.ReactNode;
  usdToCdfRate: number | null;
}) {
  const [currency, setCurrency] = useState<CurrencyCode>("USD");

  useEffect(() => {
    const stored = window.localStorage.getItem("preferred-currency");
    if (stored && CURRENCY_CODES.includes(stored as CurrencyCode)) {
      setCurrency(stored as CurrencyCode);
    }
  }, []);

  const updateCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    window.localStorage.setItem("preferred-currency", next);
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency: updateCurrency, usdToCdfRate }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("useCurrency doit être utilisé dans CurrencyProvider");
  return context;
}
