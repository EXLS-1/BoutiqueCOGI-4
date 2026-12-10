// app/page.tsx

import { Suspense } from "react";
import { Metadata } from "next";
import { MediaShow } from "@/components/media-show";

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: "Boutique COGI",
  description: "Vente en ligne - Habillement et divers",
};

export default async function Home() {

  return (

    <>
      <section className="bg-white py-8 md:py-12">
        <div className="mx-auto max-w-lg px-4">
          <div className="mx-auto w-1/2">
            <MediaShow />
          </div>
        </div>
      </section>

      <section className="min-h-75 bg-white py-10 md:py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 md:flex-row md:gap-10">
          <div id="articles" className="min-w-0 flex-1">
            <h2 className="text-3xl font-playfair font-bold uppercase mb-10 text-center text-cyan-400">
              ARTICLES
            </h2>
            <Suspense fallback={<div className="text-center text-cyan-400 text-lg">Chargement des produits...</div>}>
            </Suspense>
          </div>
        </div>
      </section>


      {/* Section Newsletter adaptée au design system */}
      <section id="newsletter" className="bg-cyan-50 text-cyan-400 border-t border-cyan-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl font-playfair font-bold uppercase mb-6">
              NEWSLETTER
            </h2>
          </div>
        </div>
      </section>
      
    </>
  );
}
