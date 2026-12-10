// app/profile/page.tsx

import Profile from "@/components/navbar/profile";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile | Boutique COGI",
  description: "Consultez vos identifiants, vos commandes et vos préférences.",
};

export default function ProfilePage() {
  return (
    <main className="py-12 px-4 bg-cyan-50 min-h-screen">
      <Profile />
      <div className="mx-auto mt-6 max-w-5xl">
        <Link
          href="/profile/security/pin"
          className="inline-flex min-h-11 items-center rounded-md border border-cyan-700 px-4 text-sm font-medium text-cyan-900 hover:bg-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-800"
        >
          Gérer mon PIN de confirmation
        </Link>
      </div>
    </main>
  );
}
