import Link from "next/link";
import PublicTools from "@/components/PublicTools";

export default function Home() {
  return (
    <main className="wrap">
      {/* HERO */}
      <section className="hero">
        <div>
          <p className="eyebrow">Neighbourhood tool lending</p>
          <h1>
            Borrow the drill. <em>Skip buying</em> the drill.
          </h1>
          <p className="hero-copy">
            The average drill is used for thirteen minutes in its entire
            life. LendLoop lets neighbours list the tools gathering dust in
            their garages, request them for a date range, and manage every
            loan safely — owners approve, admins moderate, trusted lenders
            get recognised.
          </p>
          <div className="hero-actions">
            <a className="btn" href="#tools">
              Browse available tools
            </a>
            <a className="btn btn-ghost" href="#how">
              See how it works
            </a>
          </div>
          <div className="hero-proof">
            <div className="avatars" aria-hidden="true">
              <span style={{ background: "#1B6B3A" }}>AT</span>
              <span style={{ background: "#E8A33D" }}>JM</span>
              <span style={{ background: "#14532D" }}>RK</span>
              <span style={{ background: "#7A5C2E" }}>+</span>
            </div>
            <div>
              <span className="stars" aria-hidden="true">
                ★★★★★
              </span>
              <br />
              Trusted by neighbours on 40+ streets
            </div>
          </div>
        </div>

        <div className="panel" aria-label="Preview of tools available near you">
          <div className="panel-head">
            <h3>Available near you</h3>
            <span className="live">
              <i />
              Live board
            </span>
          </div>
          <div className="tool-row">
            <span className="tool-icon" style={{ background: "#E4F2E6" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M13 2 4.5 12.5H11L9.5 22 19 10.5h-6.5L13 2Z" fill="#14532D" />
              </svg>
            </span>
            <div>
              <b>Cordless drill driver</b>
              <small>Power tools · 2 streets away</small>
            </div>
            <span className="status free">Available</span>
          </div>
          <div className="tool-row">
            <span className="tool-icon" style={{ background: "#FBEED3" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3v3M12 6c-3 0-5 2.2-5 5v7h10v-7c0-2.8-2-5-5-5Z" stroke="#8A5A10" strokeWidth="2" />
                <path d="M5 21h14" stroke="#8A5A10" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <b>Pressure washer</b>
              <small>Garden · This weekend</small>
            </div>
            <span className="status free">Available</span>
          </div>
          <div className="tool-row">
            <span className="tool-icon" style={{ background: "#E9E4F5" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M7 3v18M17 3v18M7 8h10M7 13h10M7 18h10" stroke="#4B3B78" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <b>Extension ladder</b>
              <small>Access · Back Tuesday</small>
            </div>
            <span className="status loan">On loan</span>
          </div>
          <div className="panel-foot">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              style={{ flex: "none", marginTop: 2 }}
              aria-hidden="true"
            >
              <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3Z" stroke="#E8A33D" strokeWidth="2" strokeLinejoin="round" />
              <path d="m9 12 2 2 4-4" stroke="#E8A33D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p>
              <b>Privacy by design.</b> The public board shows a tool name and
              category — never who owns it or where they live.
            </p>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="stats" aria-label="LendLoop in numbers">
        <div className="stat">
          <b>13 min</b>
          <span>average lifetime use of a drill</span>
        </div>
        <div className="stat">
          <b>38+</b>
          <span>tools listed per neighbourhood</span>
        </div>
        <div className="stat">
          <b>2 roles</b>
          <span>admin &amp; member, enforced server-side</span>
        </div>
        <div className="stat">
          <b>0</b>
          <span>owner details shown publicly</span>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="block" id="how">
        <div className="section-head">
          <p className="eyebrow">How it works</p>
          <h2>From garage shelf to garden fence, in three steps</h2>
          <p>
            No deposits held by strangers, no group-chat chaos. Every
            request, approval and return is tracked in one place.
          </p>
        </div>
        <div className="steps">
          <article className="step">
            <div className="step-num">01</div>
            <h3>List it</h3>
            <p>
              Sign in and add a tool with a category and a short
              description. It appears on the public board instantly — name
              and category only, your details stay private.
            </p>
            <span className="tag">Takes under a minute</span>
          </article>
          <article className="step">
            <div className="step-num">02</div>
            <h3>Request it</h3>
            <p>
              Pick your dates and send a request. The owner — and only the
              owner — can approve or decline it. A signed notification
              reaches them the moment you ask.
            </p>
            <span className="tag">Owner-approved, always</span>
          </article>
          <article className="step">
            <div className="step-num">03</div>
            <h3>Return it</h3>
            <p>
              Either side confirms the return. If a loan runs overdue, a
              daily reminder nudges the borrower automatically — no awkward
              doorstep conversations.
            </p>
            <span className="tag">Automatic reminders</span>
          </article>
        </div>
      </section>

      {/* AVAILABLE TOOLS — live Convex data with labelled demo fallback */}
      <section className="block" id="tools" style={{ paddingTop: "1rem" }}>
        <PublicTools />
      </section>

      {/* WHY / BENTO */}
      <section className="block" id="why">
        <div className="section-head center">
          <p className="eyebrow">Why LendLoop</p>
          <h2>Built like a product, run like a neighbourhood</h2>
          <p>
            Every safeguard a lending community needs, engineered in from the
            first line of code.
          </p>
        </div>
        <div className="bento">
          <article className="cell wide dark">
            <span className="icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3Z" stroke="#E8A33D" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </span>
            <h3>Privacy enforced in the backend, not the interface</h3>
            <p>
              Role checks live inside the server functions themselves. A
              member can only ever touch their own listings and requests —
              even a tampered client cannot reach another neighbour&apos;s
              data.
            </p>
            <div className="mini-flow">
              <span>Public board</span>
              <i>→</i>
              <span>Sign-in</span>
              <i>→</i>
              <span>Owner approval</span>
              <i>→</i>
              <span>Details shared</span>
            </div>
          </article>
          <article className="cell">
            <span className="icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="8" r="4" stroke="#14532D" strokeWidth="2" />
                <path d="M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" stroke="#14532D" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <h3>Two clear roles</h3>
            <p>
              Admins moderate listings, see every loan and mark Trusted
              Lenders. Members manage only their own.
            </p>
          </article>
          <article className="cell amber">
            <span className="icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" stroke="#8A5A10" strokeWidth="2" strokeLinejoin="round" />
                <path d="M10 21a2 2 0 0 0 4 0" stroke="#8A5A10" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <h3>Automations that follow up</h3>
            <p>
              Signed webhooks notify owners of new requests; a daily job
              chases overdue loans without ever double-sending.
            </p>
          </article>
          <article className="cell">
            <span className="icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 21s-7-4.6-9.3-9A5.4 5.4 0 0 1 12 6.5 5.4 5.4 0 0 1 21.3 12C19 16.4 12 21 12 21Z" stroke="#14532D" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </span>
            <h3>Trusted Lenders</h3>
            <p>
              Neighbours who lend reliably earn a visible badge, so borrowing
              feels safe from the first request.
            </p>
          </article>
          <article className="cell wide">
            <span className="icon-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="3" stroke="#14532D" strokeWidth="2" />
                <path d="M3 10h18M8 3v4M16 3v4" stroke="#14532D" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <h3>Date-range requests, zero double-bookings</h3>
            <p>
              Every request carries its dates. Approved loans block the
              calendar, declines free it instantly, and both sides see the
              same truth — My listings, My requests, Incoming requests,
              always in sync in real time.
            </p>
          </article>
        </div>
      </section>

      {/* COMPARE */}
      <section className="block" style={{ paddingTop: "1rem" }}>
        <div className="section-head">
          <p className="eyebrow">The maths</p>
          <h2>Buying vs borrowing</h2>
          <p>For the tools you use twice a year, ownership is the expensive option.</p>
        </div>
        <div className="compare">
          <article className="compare-card buy">
            <h3>Buying it yourself</h3>
            <ul>
              <li>Full purchase price for minutes of use</li>
              <li>Storage space in an already-full garage</li>
              <li>Batteries, blades and maintenance on you</li>
              <li>One more thing gathering dust</li>
            </ul>
            <div className="price">
              £120+ <small>for a mid-range drill</small>
            </div>
          </article>
          <article className="compare-card borrow">
            <h3>Borrowing on LendLoop</h3>
            <ul>
              <li>Free between neighbours, dates agreed up front</li>
              <li>Owner-approved, so expectations are clear</li>
              <li>Automatic reminders keep returns on time</li>
              <li>You meet the people on your street</li>
            </ul>
            <div className="price">
              £0 <small>and a thank-you</small>
            </div>
          </article>
        </div>
      </section>

      {/* TESTIMONIAL */}
      <section className="block" style={{ paddingTop: "1rem" }}>
        <figure className="quote">
          <div className="stars" style={{ fontSize: "1.2rem" }} aria-hidden="true">
            ★★★★★
          </div>
          <blockquote style={{ marginTop: "1rem" }}>
            “I listed my pressure washer on a Friday. By Sunday it had cleaned
            three driveways, and I&apos;d met neighbours I&apos;d lived
            beside for six years without knowing.”
          </blockquote>
          <figcaption>
            <b>Adaeze T.</b> · Trusted Lender, Maple Street
          </figcaption>
        </figure>
      </section>

      {/* FAQ */}
      <section className="block" id="faq" style={{ paddingTop: "1rem" }}>
        <div className="section-head center">
          <p className="eyebrow">Questions</p>
          <h2>Before you borrow</h2>
        </div>
        <div className="faq">
          <details open>
            <summary>Who can see my tools and my address?</summary>
            <p>
              Everyone can see the public board, but it only ever shows a
              tool&apos;s name and category. Your name and address are shared
              only with a borrower whose request you personally approve.
            </p>
          </details>
          <details>
            <summary>What if a tool comes back late?</summary>
            <p>
              A daily automated reminder nudges the borrower until the return
              is confirmed. Admins can see all active loans and step in if a
              loan stalls.
            </p>
          </details>
          <details>
            <summary>Who decides if I can borrow something?</summary>
            <p>
              The owner, always. Admins moderate the board and recognise
              Trusted Lenders, but no one can approve a request on someone
              else&apos;s tool.
            </p>
          </details>
          <details>
            <summary>Does it cost anything?</summary>
            <p>
              Lending between neighbours is free. LendLoop simply keeps the
              requests, dates and returns organised so goodwill doesn&apos;t
              turn into confusion.
            </p>
          </details>
        </div>
      </section>

      {/* CTA */}
      <section className="block" id="cta" style={{ paddingTop: "1rem" }}>
        <div className="cta">
          <p className="eyebrow" style={{ color: "var(--amber)" }}>
            Your garage is a library
          </p>
          <h2>List your first tool today</h2>
          <p>
            It takes under a minute, your details stay private, and somewhere
            on your street is a project waiting for exactly what you own.
          </p>
          <Link className="btn btn-amber" href="/dashboard">
            Open your dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
