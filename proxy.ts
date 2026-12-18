// middleware.ts
import { clerkMiddleware } from "@clerk/nextjs/server";

// Public routes that should be accessible without authentication
// Using exact matching + prefix matching to avoid false positives
// (e.g., "/sign-in" should not match "/sign-in-callback")
const publicRoutes = ["/", "/auth/signin", "/auth/sign-up", "/auth/forgot-password", "/auth/updated-password", "/auth/verify-2fa", "/sign-in", "/api/webhooks/clerk"];

export default clerkMiddleware(async (auth, req) => {
  const isPublicRoute = publicRoutes.some((route) => {
    if (route === "/") return true;
    // Exact match or startsWith with trailing slash check
    return req.nextUrl.pathname === route || req.nextUrl.pathname.startsWith(route + "/");
  });

  if (!isPublicRoute) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
