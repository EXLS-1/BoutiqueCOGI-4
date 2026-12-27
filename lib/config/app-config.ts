import { unstable_rethrow } from "next/navigation";
import { db } from "@/prisma/db";
import { createUsdToCdfRateLoader } from "@/lib/config/usd-cdf-rate";

const loadUsdToCdfRate = createUsdToCdfRateLoader({
  fetchConfig: () => db.orm.public.AppConfig.first(),
  rethrow: unstable_rethrow,
  onError: (error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[AppConfig] Impossible de charger usdToCdfRate (fallback null) : ${message}`);
  },
});

export async function getUsdToCdfRate(): Promise<number | null> {
  return loadUsdToCdfRate();
}
