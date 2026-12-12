// middleware.ts
import { clerkMiddleware } from "@clerk/nextjs/server";

// Public routes that should be accessible without authentication
// Using simple string matching instead of the deprecated createRouteMatcher
const publicRoutes = ["/", "/auth/signin", "/auth/sign-up", "/auth/sign-up", "/auth/sign-in", "/auth/forgot-password", "/auth/updated-password", "/auth/verify-2fa", "/sign-in", "/api/webhooks/clerk"];

export default clerkMiddleware(async (auth, req) => {
  const isPublicRoute = publicRoutes.some((route) => req.nextUrl.pathname.startsWith(route) || req.nextUrl.pathname === route);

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
