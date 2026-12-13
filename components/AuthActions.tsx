"use client";

import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";

export default function AuthActions() {
  return (
    <div className="nav-cta">
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="btn btn-ghost" type="button">
            Sign in
          </button>
        </SignInButton>
        <Link className="btn" href="/dashboard">
          List a tool
        </Link>
      </Show>
      <Show when="signed-in">
        <Link className="btn" href="/dashboard">
          List a tool
        </Link>
        <UserButton />
      </Show>
    </div>
  );
}
