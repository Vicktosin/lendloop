import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import AuthActions from "@/components/AuthActions";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "LendLoop — Borrow the drill. Skip buying the drill.",
  description:
    "A neighbourhood tool-lending board: list tools, request them for a date range, and manage loans safely. Built with Next.js, Clerk, Convex and n8n.",
};

function LogoMark() {
  return (
    <span className="logo-mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path
          d="M4 12a8 8 0 0 1 14.9-3M20 12a8 8 0 0 1-14.9 3"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M19 4v5h-5M5 20v-5h5"
          stroke="#E8A33D"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>
          <header className="site-header">
            <div className="wrap nav">
              <Link className="logo" href="/">
                <LogoMark />
                LendLoop
              </Link>
              <nav className="nav-links" aria-label="Main navigation">
                <Link href="/#how">How it works</Link>
                <Link href="/#tools">Available tools</Link>
                <Link href="/#why">Why LendLoop</Link>
                <Link href="/dashboard">Dashboard</Link>
              </nav>
              {/* Clerk reads request-time session data; stream it in behind a
                  Suspense boundary so the static shell can prerender. */}
              <Suspense fallback={<div className="auth-actions" />}>
                <AuthActions />
              </Suspense>
            </div>
          </header>

          <Suspense
            fallback={
              <main className="container">
                <p className="notice">Loading LendLoop…</p>
              </main>
            }
          >
            <ConvexClientProvider>{children}</ConvexClientProvider>
          </Suspense>

          <footer className="site-footer">
            <div className="wrap">
              <div className="foot-grid">
                <div className="foot-brand">
                  <Link className="logo" href="/">
                    <LogoMark />
                    LendLoop
                  </Link>
                  <p>
                    The neighbourhood tool-lending board. Borrow the drill,
                    skip buying the drill.
                  </p>
                </div>
                <div>
                  <h4>Product</h4>
                  <ul>
                    <li>
                      <Link href="/#how">How it works</Link>
                    </li>
                    <li>
                      <Link href="/#tools">Available tools</Link>
                    </li>
                    <li>
                      <Link href="/#why">Why LendLoop</Link>
                    </li>
                    <li>
                      <Link href="/dashboard">List a tool</Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <h4>Trust &amp; safety</h4>
                  <ul>
                    <li>
                      <Link href="/#why">Privacy by design</Link>
                    </li>
                    <li>
                      <Link href="/#why">Trusted Lenders</Link>
                    </li>
                    <li>
                      <Link href="/#faq">Late returns</Link>
                    </li>
                    <li>
                      <Link href="/#faq">Owner approval</Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <h4>Company</h4>
                  <ul>
                    <li>
                      <Link href="/#faq">FAQ</Link>
                    </li>
                    <li>
                      <Link href="/dashboard">Your dashboard</Link>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="foot-base">
                <span>© 2026 LendLoop. Built for neighbourhoods.</span>
                <span>Privacy · Terms · Community guidelines</span>
              </div>
            </div>
          </footer>
        </body>
      </html>
    </ClerkProvider>
  );
}
