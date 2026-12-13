import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Next.js 16 renamed the middleware convention to "proxy". Clerk's
// middleware handler is exported as this app's proxy, so Clerk session
// handling runs before requests and /dashboard requires sign-in. This is
// only an optimistic gate: every Convex function re-checks identity and
// ownership on the server.
const isProtectedRoute = createRouteMatcher(["/dashboard(.*)"]);

const handler = clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request)) {
    await auth.protect();
  }
});

export default handler;

export const config = {
  matcher: [
    // Skip Next.js internals and static files unless they carry an extension
    // commonly used by pages.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes.
    "/(api|trpc)(.*)",
  ],
};
