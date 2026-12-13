# LendLoop

A neighbourhood tool-lending board: neighbours list tools, request them for a
date range, approve or decline requests, and track loans through to return.

Built with **Next.js (App Router) + TypeScript**, **Clerk** authentication,
**Convex** as the backend/database, and **n8n** for notification and reminder
automation.

> **Status:** the full application is implemented — public board, Clerk
> sign-in, listings, borrow requests, approvals, loans, admin moderation and
> both n8n workflows. The Clerk application and Convex deployment
> (`brainy-hamster-52`) exist; `.env.local.example` documents every variable.
> `convex/_generated/` is a stand-in modelled on Convex's code-generation
> template so the code type-checks before the first deploy; running
> `npx convex dev` replaces it with real generated types and deploys the
> functions.

## What is implemented

- **Public catalogue** — anyone can browse available tools. The public Convex
  query returns **only the tool name and category**: no owner ID, description,
  contact details or timestamps.
- **Accounts & profiles** — Clerk sign-in (modal) with `ConvexProviderWithClerk`.
  On first dashboard visit, `users.ensureProfile` creates the Convex profile.
- **Listings** — signed-in users create, edit, pause and remove their own
  listings.
- **Borrow requests** — signed-in users request a tool for an inclusive date
  range, with duplicate-overlap protection. Owners see incoming requests with
  the borrower's display name and Trusted Lender badge.
- **Approvals & loans** — only the tool's owner can approve/decline. Approval
  creates a loan, reserves the tool, and blocks overlapping approvals. Either
  participant (borrower or owner) can mark the loan returned; the tool then
  becomes available again.
- **Roles, enforced in Convex** — every private query/mutation re-checks the
  Clerk identity, profile, ownership and role on the server:
  - `user`: own listings/requests/loans only.
  - `admin`: remove **any** listing (with a stored reason), view **all** loans,
    and mark users as **Trusted Lenders**.
  - Admin status comes from the server-side `LENDLOOP_ADMIN_CLERK_USER_IDS`
    environment variable — never from a client-supplied value.
- **Automation** — a transactional outbox (`webhookEvents`) plus a
  scheduled Convex action sends borrow-request events to n8n with an
  HMAC-SHA256 signature. Internal Convex functions provide overdue-reminder
  candidates and an idempotent write-back for the daily n8n workflow.

## Architecture

```text
Browser
  │  Clerk session (JWT template: "convex")
  ▼
Next.js App Router ── ClerkProvider + ConvexProviderWithClerk
  │  React hooks (useQuery / useMutation)
  ▼
Convex functions (all authorization lives here)
  ├── tools            public catalogue (name + category only) + CRUD
  ├── borrowRequests   create / approve / decline / cancel
  ├── loans            mine / mark returned / admin oversight
  ├── users            profile bootstrap / Trusted Lender admin
  └── integrations     internal-only notification + reminder functions
        │  scheduled action, HMAC-signed JSON
        ▼
      n8n ── borrow-request email to the tool owner
        └── daily overdue scan -> borrower email -> idempotent write-back
```

### Data model (`convex/schema.ts`)

| Table           | Purpose                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| `users`         | Clerk identity link, display name, notification email, `role`, Trusted Lender flag. |
| `tools`         | Listings: owner, name, category, optional description/condition, availability, active/removed status. |
| `borrowRequests`| Borrower, owner (denormalised for checks), tool, date range, optional message, pending/approved/declined/cancelled. |
| `loans`         | Created on approval: request/tool/borrower/owner, dates, due date, active/returned, reminder bookkeeping. |
| `webhookEvents` | Integration outbox/receipts keyed by an idempotency `eventKey`.         |

## Local setup

Prerequisites: Node.js 20+, npm, and Docker (only for self-hosted n8n).

### 1. Install and configure environment variables

```bash
npm install
cp .env.local.example .env.local
```

Fill in `.env.local` (see [Environment variables](#environment-variables)).
Do not commit `.env.local` or any real key.

### 2. Clerk application

1. The Clerk application exists; its publishable key is in
   `.env.local.example`. Copy the **secret key** from the Clerk Dashboard
   (API keys) into `.env.local` — it is never committed.
2. Create a **JWT template named `convex`** (Clerk Dashboard → JWT templates).
   Its issuer is the frontend API domain
   `https://accepted-wren-4936.clerk.accounts.dev`, already the default in
   `convex/auth.config.ts`.

Authentication wiring already in the repo:

- `app/layout.tsx` wraps the app in `ClerkProvider` and
  `ConvexClientProvider` (`ConvexProviderWithClerk` + Clerk's `useAuth`).
- `proxy.ts` is the Next.js 16 proxy file (the renamed middleware
  convention). It runs Clerk's handler and protects `/dashboard`. It is an
  optimistic gate only — Convex re-authorizes everything.
- `convex/auth.config.ts` tells Convex to trust the Clerk `convex` JWT
  template.

### 3. Deploy the Convex functions

```bash
npx convex dev
```

Select the existing `brainy-hamster-52` deployment when prompted. This
deploys the schema and functions, writes `CONVEX_DEPLOYMENT` to
`.env.local`, and regenerates `convex/_generated/` with real types. Then set
the server-side environment
variables **on the Convex deployment** (Dashboard → Settings → Environment
Variables, or `npx convex env set NAME value`):

```text
CLERK_JWT_ISSUER_DOMAIN
LENDLOOP_ADMIN_CLERK_USER_IDS   (comma-separated Clerk user IDs; optional)
N8N_BORROW_REQUEST_WEBHOOK_URL (after step 4; optional until then)
N8N_WEBHOOK_SECRET              (must match the n8n environment)
```

### 4. Run the app

```bash
npm run dev
```

Open http://localhost:3000. Browse is public; sign in to open the dashboard,
list a tool, and request one.

Useful checks:

```bash
npm run typecheck
npm run lint
npm run build
```

### 5. Run n8n (self-hosted, optional for the core app)

```bash
cd workflows
# Provide real values through the shell or an uncommitted workflows/.env:
# N8N_ENCRYPTION_KEY, N8N_WEBHOOK_SECRET, LENDLOOP_INTEGRATIONS_TOKEN,
# LENDLOOP_FROM_EMAIL, LENDLOOP_OPS_EMAIL, WEBHOOK_URL
docker compose up -d
```

Open http://localhost:5678, create the n8n owner account, then:

1. Import `workflows/error-workflow.json` and activate it.
2. Import `workflows/borrow-request-notification.json` and
   `workflows/daily-overdue-reminders.json`.
3. In each imported workflow, configure the **LendLoop SMTP** credential.
4. In both automation workflows' settings, select **LendLoop — Error
   Handler** as the error workflow. (n8n stores this link by workflow ID, so
   it cannot be hard-coded in a portable export.)
5. Set the production webhook URL from the borrow-request workflow as
   `N8N_BORROW_REQUEST_WEBHOOK_URL` on the Convex deployment, using the same
   `N8N_WEBHOOK_SECRET` in both environments.
6. Activate the workflows.

#### The two automation workflows

- **Borrow-request notification** — Convex inserts an outbox row and schedules
  an action that POSTs `{ eventKey, type, occurredAt, data }` to n8n with
  `x-lendloop-signature: HMAC-SHA256(rawBody, N8N_WEBHOOK_SECRET)`. The n8n
  Code node verifies the signature in constant time before emailing the tool
  owner. Convex marks the outbox event `sent` only after n8n responds
  successfully, so retries safely reuse the same `eventKey`.
  The compose file sets `NODE_FUNCTION_ALLOW_BUILTIN=crypto` because the
  verification node uses Node's crypto module.
- **Daily overdue reminders** — at 08:00 UTC, n8n asks the candidates endpoint
  for active loans whose due date has passed and that have not already been
  reminded that day, emails each borrower, then writes back
  `{ loanId, date, eventKey, status: "sent" }`. The Convex write-back
  (`integrations.markOverdueReminderSent`) validates that the `eventKey`
  matches the loan + date and no-ops if that day's reminder was already
  recorded, so replays never double-count. Email and HTTP nodes retry up to
  3 times; failures route to the error workflow.
  The authenticated Convex HTTP bridge (`convex/http.ts`) serves
  `POST /lendloop/overdue-candidates` and `POST /lendloop/overdue-mark-sent`
  on the deployment's `.convex.site` domain, guarded by the bearer
  `LENDLOOP_INTEGRATIONS_TOKEN` (constant-time comparison) and delegating to
  the internal functions in `convex/integrations.ts`. Point
  `CONVEX_OVERDUE_CANDIDATES_URL` / `CONVEX_OVERDUE_MARK_SENT_URL` at those
  endpoints (see `.env.local.example`).

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex deployment URL. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk publishable key. |
| `CLERK_SECRET_KEY` | Next.js server | Clerk secret key. Never expose client-side. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / `..._SIGN_UP_URL` | Next.js | Optional; only for dedicated auth pages. |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex deployment | Issuer of the Clerk `convex` JWT template. |
| `LENDLOOP_ADMIN_CLERK_USER_IDS` | Convex deployment | Comma-separated Clerk user IDs granted the admin role. |
| `N8N_BORROW_REQUEST_WEBHOOK_URL` | Convex deployment | Production webhook URL of the n8n notification workflow. |
| `N8N_WEBHOOK_SECRET` | Convex + n8n | Shared HMAC secret for borrow-request webhooks. |
| `LENDLOOP_INTEGRATIONS_TOKEN` | Convex deployment + n8n | Bearer token for the overdue candidates/write-back endpoints. |
| `CONVEX_OVERDUE_CANDIDATES_URL` | n8n | Endpoint returning overdue reminder candidates. |
| `CONVEX_OVERDUE_MARK_SENT_URL` | n8n | Idempotent reminder write-back endpoint. |
| `LENDLOOP_FROM_EMAIL` | n8n | Sender address for automation emails. |
| `LENDLOOP_OPS_EMAIL` | n8n | Recipient for error-workflow alerts. |
| `N8N_ENCRYPTION_KEY` | n8n | Encrypts stored n8n credentials. Set a real value before real use. |
| `WEBHOOK_URL` | n8n | Public base URL n8n uses when displaying webhook URLs. |

## Security & data-minimisation decisions

- **Public means minimal.** The anonymous catalogue query maps rows to
  `{ _id, name, category }` in the function itself, so future schema fields
  cannot leak by accident through a spread.
- **Server-side authorization everywhere.** The Next.js proxy and hidden UI
  buttons are conveniences. Ownership (`ownerId`/`borrowerId` compared to the
  caller's Convex profile) and role checks run inside each Convex function.
- **No contact details in app queries.** Emails are stored for notification
  delivery and are only read by **internal** Convex functions used by the
  automation path. Admin views deliberately exclude email addresses.
- **No precise location is collected at all.** LendLoop is neighbourhood
  scale by category and conversation, not by address or geolocation.
- **Bounded inputs.** Names, categories, descriptions and messages are
  trimmed and length-limited; date ranges must be real `YYYY-MM-DD` calendar
  dates with `endDate >= startDate`.
- **Auditable decisions.** Requests store `decidedAt`/`decidedBy`; listing
  removals store `removedAt`/`removedBy` and an optional admin reason; loans
  store `returnedBy`.
- **Signed, idempotent integrations.** Borrow-request webhooks are
  HMAC-signed and keyed by `eventKey`; overdue reminders use a per-loan,
  per-day key and a write-back that validates and de-duplicates.
- **Secrets stay in environment variables.** `.env.example` contains names
  only; `.env*` is git-ignored except the example file.

## What would change for production

- Run Convex code generation in CI and commit the real
  `convex/_generated/` output instead of the pre-deploy stand-in.
- Add request-size limits and replay protection (signed timestamps) to the
  overdue HTTP endpoints, on top of the bearer-token check.
- Add automated tests: Convex function tests for every authorization rule
  (especially cross-user access), date-overlap cases, and Playwright
  end-to-end tests for list → request → approve → return.
- Sync Clerk users via Clerk webhooks (profile updates, account deletion)
  instead of only bootstrapping on first dashboard visit, and add a data
  export/deletion flow for privacy requests.
- Move email to a verified sending domain (SPF/DKIM/DMARC) and add
  notification preferences and an in-app notifications inbox.
- Add tool photos via Convex storage with upload limits and image scanning,
  plus report/block tooling alongside admin removal.
- Add observability (Convex + n8n execution alerts are a start), rate
  limiting on public queries, and backups/retention policies for the
  `webhookEvents` outbox.
- Require MFA for admin accounts and review the admin bootstrap list
  regularly; consider moving roles into Clerk metadata with server-side
  verification if the admin team grows.
