// app/profile/page.tsx

import Profile from "@/components/navbar/profile";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile | Boutique COGI",
  description: "Consultez vos identifiants, vos commandes et vos préférences.",
};

export default function ProfilePage() {
  return (
    <main className="py-12 px-4 bg-cyan-50 min-h-screen">
      
      <Profile />
      
    </main>
  );
}
