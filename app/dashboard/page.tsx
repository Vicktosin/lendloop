"use client";

import { Show, SignInButton } from "@clerk/nextjs";
import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";

export default function DashboardPage() {
  return (
    <main className="container">
      <section className="page-heading">
        <p className="eyebrow">Your LendLoop</p>
        <h1>Listings, requests and loans</h1>
      </section>

      <Suspense fallback={<p className="notice">Loading…</p>}>
        <Show when="signed-out">
          <div className="notice">
            <p>You need to sign in before you can list or borrow tools.</p>
            <SignInButton mode="modal">
              <button className="button" type="button">
                Sign in to continue
              </button>
            </SignInButton>
          </div>
        </Show>

        <Show when="signed-in">
          <Dashboard />
        </Show>
      </Suspense>
    </main>
  );
}
