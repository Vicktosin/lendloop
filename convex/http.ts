import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

/**
 * Authenticated HTTP bridge for the n8n daily overdue-reminder workflow.
 *
 * These are the only HTTP endpoints LendLoop exposes. Both require the
 * shared bearer token (LENDLOOP_INTEGRATIONS_TOKEN, set on the Convex
 * deployment and in the n8n environment) and delegate to internal
 * functions, so borrower emails never travel through the public app API.
 *
 *   POST /lendloop/overdue-candidates  { date: "YYYY-MM-DD" }
 *   POST /lendloop/overdue-mark-sent   { loanId, date, eventKey, status }
 *
 * The mark-sent write-back is idempotent: replaying the same
 * loan + date + eventKey no-ops instead of double-counting a reminder.
 */

function isAuthorized(request: Request): boolean {
  const expected = process.env.LENDLOOP_INTEGRATIONS_TOKEN;
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (presented.length !== expected.length) return false;
  // Constant-time comparison so the token cannot be probed byte by byte.
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= presented.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const overdueCandidates = httpAction(async (ctx, request) => {
  if (!isAuthorized(request)) return json({ error: "unauthorized" }, 401);
  let body: { date?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid JSON body" }, 400);
  }
  const date =
    typeof body.date === "string" && body.date
      ? body.date
      : new Date().toISOString().slice(0, 10);
  const candidates = await ctx.runQuery(
    internal.integrationsData.listOverdueReminderCandidates,
    { date },
  );
  return json({ date, candidates });
});

const overdueMarkSent = httpAction(async (ctx, request) => {
  if (!isAuthorized(request)) return json({ error: "unauthorized" }, 401);
  let body: {
    loanId?: unknown;
    date?: unknown;
    eventKey?: unknown;
    status?: unknown;
    error?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid JSON body" }, 400);
  }
  if (
    typeof body.loanId !== "string" ||
    typeof body.date !== "string" ||
    typeof body.eventKey !== "string"
  ) {
    return json({ error: "loanId, date and eventKey are required" }, 400);
  }
  if (body.status === "failed") {
    const recorded = await ctx.runMutation(
      internal.integrationsData.recordOverdueReminderFailure,
      {
        loanId: body.loanId as Id<"loans">,
        date: body.date,
        eventKey: body.eventKey,
        error: typeof body.error === "string" ? body.error : "send failed",
      },
    );
    return json({ recorded });
  }
  const result = await ctx.runMutation(
    internal.integrationsData.markOverdueReminderSent,
    { loanId: body.loanId as Id<"loans">, date: body.date, eventKey: body.eventKey },
  );
  return json(result);
});

const http = httpRouter();
http.route({
  path: "/lendloop/overdue-candidates",
  method: "POST",
  handler: overdueCandidates,
});
http.route({
  path: "/lendloop/overdue-mark-sent",
  method: "POST",
  handler: overdueMarkSent,
});

export default http;
