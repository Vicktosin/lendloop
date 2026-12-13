import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  cleanOptionalText,
  cleanShortText,
  requireAdmin,
  requireCurrentUser,
} from "./lib/auth";

const MAX_PUBLIC_LIMIT = 100;

function publicTool(tool: { _id: string; name: string; category: string }) {
  // Deliberately the only shape an anonymous caller can ever receive:
  // no owner ID, no description, no contact details, no timestamps.
  return { _id: tool._id, name: tool.name, category: tool.category };
}

/**
 * Public, read-only catalogue. Returns ONLY the tool name and category for
 * currently available listings, as the brief requires.
 */
export const listAvailable = query({
  args: {
    category: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(
      Math.max(args.limit ?? 50, 1),
      MAX_PUBLIC_LIMIT,
    );

    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category_status_availability", (q) =>
            q
              .eq("category", args.category!)
              .eq("status", "active")
              .eq("isAvailable", true),
          )
          .order("desc")
          .take(limit)
      : await ctx.db
          .query("tools")
          .withIndex("by_status_availability", (q) =>
            q.eq("status", "active").eq("isAvailable", true),
          )
          .order("desc")
          .take(limit);

    return tools.map(publicTool);
  },
});

/** Admin moderation catalogue: all listings, including removed ones. */
export const listForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const tools = await ctx.db.query("tools").order("desc").take(300);
    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          status: tool.status,
          isAvailable: tool.isAvailable,
          ownerDisplayName: owner?.displayName ?? "LendLoop member",
          createdAt: tool.createdAt,
        };
      }),
    );
  },
});

export const createListing = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    description: v.optional(v.string()),
    condition: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const owner = await requireCurrentUser(ctx);
    const now = Date.now();

    return await ctx.db.insert("tools", {
      ownerId: owner._id,
      name: cleanShortText(args.name, "Tool name", 120),
      category: cleanShortText(args.category, "Category", 60),
      description: cleanOptionalText(args.description, "Description", 1_000),
      condition: cleanOptionalText(args.condition, "Condition", 120),
      isAvailable: true,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const myListings = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    return await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(200);
  },
});

export const updateListing = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.optional(v.string()),
    category: v.optional(v.string()),
    description: v.optional(v.string()),
    condition: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") {
      throw new ConvexError("Listing not found.");
    }
    if (tool.ownerId !== user._id && user.role !== "admin") {
      throw new ConvexError("You can only edit your own listings.");
    }

    await ctx.db.patch(args.toolId, {
      ...(args.name !== undefined
        ? { name: cleanShortText(args.name, "Tool name", 120) }
        : {}),
      ...(args.category !== undefined
        ? { category: cleanShortText(args.category, "Category", 60) }
        : {}),
      ...(args.description !== undefined
        ? {
            description: cleanOptionalText(
              args.description,
              "Description",
              1_000,
            ),
          }
        : {}),
      ...(args.condition !== undefined
        ? { condition: cleanOptionalText(args.condition, "Condition", 120) }
        : {}),
      updatedAt: Date.now(),
    });
    return args.toolId;
  },
});

export const setAvailability = mutation({
  args: {
    toolId: v.id("tools"),
    isAvailable: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") {
      throw new ConvexError("Listing not found.");
    }
    if (tool.ownerId !== user._id && user.role !== "admin") {
      throw new ConvexError("You can only change your own listings.");
    }
    await ctx.db.patch(args.toolId, {
      isAvailable: args.isAvailable,
      updatedAt: Date.now(),
    });
    return args.toolId;
  },
});

async function assertNoActiveLoan(
  ctx: { db: import("./_generated/server").MutationCtx["db"] },
  toolId: import("./_generated/dataModel").Id<"tools">,
) {
  const activeLoan = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) =>
      q.eq("toolId", toolId).eq("status", "active"),
    )
    .first();
  if (activeLoan) {
    throw new ConvexError("This tool has an active loan and cannot be removed yet.");
  }
}

export const removeMyListing = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") {
      throw new ConvexError("Listing not found.");
    }
    if (tool.ownerId !== user._id) {
      throw new ConvexError("You can only remove your own listings.");
    }
    await assertNoActiveLoan(ctx, args.toolId);
    await ctx.db.patch(args.toolId, {
      status: "removed",
      isAvailable: false,
      removedAt: Date.now(),
      removedBy: user._id,
      updatedAt: Date.now(),
    });
    return args.toolId;
  },
});

/** Admin moderation: an admin may remove ANY listing, with a reason kept. */
export const removeListingAsAdmin = mutation({
  args: {
    toolId: v.id("tools"),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status === "removed") {
      throw new ConvexError("Listing not found.");
    }
    await assertNoActiveLoan(ctx, args.toolId);
    await ctx.db.patch(args.toolId, {
      status: "removed",
      isAvailable: false,
      removedAt: Date.now(),
      removedBy: admin._id,
      removalReason: cleanOptionalText(args.reason, "Removal reason", 300),
      updatedAt: Date.now(),
    });
    return args.toolId;
  },
});
