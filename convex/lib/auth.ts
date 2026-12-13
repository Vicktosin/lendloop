import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  return await ctx.db
    .query("users")
    .withIndex("by_clerk_user_id", (q) =>
      q.eq("clerkUserId", identity.subject),
    )
    .unique();
}

export async function requireCurrentUser(ctx: Ctx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError("You must be signed in to do that.");
  }

  const user = await getCurrentUser(ctx);
  if (!user) {
    throw new ConvexError(
      "Your LendLoop profile has not been created yet. Open the dashboard once to finish setup.",
    );
  }

  return user;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireCurrentUser(ctx);
  if (user.role !== "admin") {
    throw new ConvexError("This action requires an admin account.");
  }
  return user;
}

/**
 * Admin bootstrap is deliberately server-side configuration, never a client
 * supplied flag. Set LENDLOOP_ADMIN_CLERK_USER_IDS in the Convex deployment
 * environment to a comma-separated list of Clerk user IDs.
 */
export function isConfiguredAdmin(clerkUserId: string): boolean {
  const configured = process.env.LENDLOOP_ADMIN_CLERK_USER_IDS ?? "";
  return configured
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .includes(clerkUserId);
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function assertDateString(value: string, fieldName: string): void {
  if (!DATE_PATTERN.test(value)) {
    throw new ConvexError(`${fieldName} must use YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ConvexError(`${fieldName} must be a real calendar date.`);
  }
}

export function assertDateRange(startDate: string, endDate: string): void {
  assertDateString(startDate, "Start date");
  assertDateString(endDate, "End date");
  // ISO calendar dates sort correctly as strings.
  if (endDate < startDate) {
    throw new ConvexError("End date must be on or after the start date.");
  }
}

export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function cleanShortText(
  value: string,
  fieldName: string,
  maxLength: number,
): string {
  const cleaned = value.trim();
  if (!cleaned) throw new ConvexError(`${fieldName} is required.`);
  if (cleaned.length > maxLength) {
    throw new ConvexError(`${fieldName} must be ${maxLength} characters or fewer.`);
  }
  return cleaned;
}

export function cleanOptionalText(
  value: string | undefined,
  fieldName: string,
  maxLength: number,
): string | undefined {
  if (value === undefined) return undefined;
  const cleaned = value.trim();
  if (!cleaned) return undefined;
  if (cleaned.length > maxLength) {
    throw new ConvexError(`${fieldName} must be ${maxLength} characters or fewer.`);
  }
  return cleaned;
}
