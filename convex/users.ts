import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getCurrentUser,
  isConfiguredAdmin,
  requireAdmin,
} from "./lib/auth";

/**
 * Creates the Convex profile for the signed-in Clerk user on first use.
 * The role is derived on the server: a Clerk user ID listed in
 * LENDLOOP_ADMIN_CLERK_USER_IDS becomes an admin; everyone else is a user.
 * Clients can never pass a role in.
 */
export const ensureProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You must be signed in.");

    const now = Date.now();
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_user_id", (q) =>
        q.eq("clerkUserId", identity.subject),
      )
      .unique();

    const displayName = identity.name ?? existing?.displayName;
    const email = identity.email ?? existing?.email;
    const role =
      existing?.role === "admin" || isConfiguredAdmin(identity.subject)
        ? "admin"
        : "user";

    if (existing) {
      await ctx.db.patch(existing._id, {
        displayName,
        email,
        role,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkUserId: identity.subject,
      displayName,
      email,
      role,
      isTrustedLender: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

/** The signed-in user's own profile, or null before sign-in/setup. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      displayName: user.displayName,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
      createdAt: user.createdAt,
    };
  },
});

/** Admin-only directory used for Trusted Lender management. No emails. */
export const listForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").order("desc").take(200);
    return users.map((user) => ({
      _id: user._id,
      displayName: user.displayName,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
      createdAt: user.createdAt,
    }));
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrustedLender: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("User not found.");
    await ctx.db.patch(args.userId, {
      isTrustedLender: args.isTrustedLender,
      updatedAt: Date.now(),
    });
    return args.userId;
  },
});
