// app/layout.tsx

import { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "@/app/globals.css";
import React, { Suspense } from "react";
import Navbar from "@/components/navbar/navbar";
import Navbar2 from "@/components/navbar/navbar2";
import { SidebarToggleProvider } from "@/components/sidebar/sidebar-toggle-context";
import { Footer } from "@/components/footer/footer";

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: "Boutique COGI",
  description: "Vente en ligne - Habillement et divers",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  

  return (
    <ClerkProvider>
      <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning>
        <body className="font-sans">
          <SidebarToggleProvider>
            <div className="group/navigation sticky top-0 z-50">
              <Navbar />
              <Navbar2 />
            </div>
            <Suspense fallback={<div className="min-h-screen pt-14">Chargement...</div>}>
              <main className="min-h-screen pt-14">
                {children}
                {/* Chargez vos scripts ici de manière optimisée */}
              </main>
            </Suspense>
          </SidebarToggleProvider>
          <Suspense fallback={<div className="min-h-32 animate-pulse bg-gray-100" aria-hidden="true" />}>
            <Footer/>
          </Suspense>
        </body>
      </html>
    </ClerkProvider>
  );
}
