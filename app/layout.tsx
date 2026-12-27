// app/layout.tsx

import { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "@/app/globals.css";
import React, { Suspense } from "react";
import Navbar, { NavbarSkeleton } from "@/components/navbar/navbar";
import Navbar2 from "@/components/navbar/navbar2";
import { SidebarToggleProvider } from "@/components/sidebar/sidebar-toggle-context";
import Sidebar from "@/components/sidebar/sidebar-server";
import { Footer } from "@/components/footer/footer";
import { AdminStepUpProvider } from "@/components/admin/admin-shared/admin-step-up-provider";
import { CurrencyProvider } from "@/components/currency/currency-provider";
import { getUsdToCdfRate } from "@/lib/config/app-config";

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: "Boutique COGI",
  description: "Vente en ligne - Habillement et divers",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const usdToCdfRate = await getUsdToCdfRate();

  return (
    <ClerkProvider>
      <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning>
        <body className="font-sans">
          <CurrencyProvider usdToCdfRate={usdToCdfRate}>
          <AdminStepUpProvider>
            <SidebarToggleProvider>
              <div className="group/navigation sticky top-0 z-50">
                <Suspense fallback={<NavbarSkeleton />}>
                  <Navbar />
                  <Navbar2 />
                </Suspense>
              </div>
              <main className="min-h-screen pt-14">
                <Suspense fallback={null}>{children}</Suspense>
              </main>
              <Sidebar />
            </SidebarToggleProvider>
            <Suspense>
              <Footer />
            </Suspense>
          </AdminStepUpProvider>
          </CurrencyProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
