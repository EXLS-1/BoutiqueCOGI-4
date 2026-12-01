// app/auth/sign-in/[[...sign-in]]/page.tsx

"use client";

import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return <SignIn routing="path" path="/auth/sign-in" />;
}
