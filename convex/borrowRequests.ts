import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import {
  assertDateRange,
  cleanOptionalText,
  dateRangesOverlap,
  requireCurrentUser,
} from "./lib/auth";

export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const borrower = await requireCurrentUser(ctx);
    assertDateRange(args.startDate, args.endDate);

    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") {
      throw new ConvexError("That listing is no longer available.");
    }
    if (tool.ownerId === borrower._id) {
      throw new ConvexError("You cannot borrow your own tool.");
    }
    if (!tool.isAvailable) {
      throw new ConvexError("That tool is not currently available.");
    }

    // Prevent duplicate overlapping requests by the same borrower.
    const myExisting = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool_status", (q) => q.eq("toolId", args.toolId))
      .collect();
    const duplicate = myExisting.some(
      (request) =>
        request.borrowerId === borrower._id &&
        (request.status === "pending" || request.status === "approved") &&
        dateRangesOverlap(
          request.startDate,
          request.endDate,
          args.startDate,
          args.endDate,
        ),
    );
    if (duplicate) {
      throw new ConvexError(
        "You already have a pending or approved request for this tool over those dates.",
      );
    }

    const now = Date.now();
    const borrowRequestId = await ctx.db.insert("borrowRequests", {
      toolId: tool._id,
      borrowerId: borrower._id,
      ownerId: tool.ownerId,
      startDate: args.startDate,
      endDate: args.endDate,
      message: cleanOptionalText(args.message, "Message", 500),
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    // Outbox row first, then a scheduled action performs the signed webhook
    // call. The shared eventKey makes delivery safe to retry.
    await ctx.db.insert("webhookEvents", {
      eventKey: `borrow-request:${borrowRequestId}`,
      type: "borrow_request_created",
      borrowRequestId,
      status: "pending",
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(
      0,
      internal.integrations.dispatchBorrowRequestNotification,
      { borrowRequestId },
    );

    return borrowRequestId;
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower_status", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(200);

    return await Promise.all(
      requests.map(async (request) => {
        const [tool, owner] = await Promise.all([
          ctx.db.get(request.toolId),
          ctx.db.get(request.ownerId),
        ]);
        return {
          ...request,
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "",
          ownerIsTrustedLender: owner?.isTrustedLender ?? false,
        };
      }),
    );
  },
});

export const incomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_owner_status", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(200);

    return await Promise.all(
      requests.map(async (request) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(request.toolId),
          ctx.db.get(request.borrowerId),
        ]);
        return {
          ...request,
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "",
          borrowerDisplayName: borrower?.displayName ?? "LendLoop member",
          borrowerIsTrustedLender: borrower?.isTrustedLender ?? false,
        };
      }),
    );
  },
});

export const cancel = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found.");
    if (request.borrowerId !== user._id) {
      throw new ConvexError("You can only cancel your own requests.");
    }
    if (request.status !== "pending") {
      throw new ConvexError("Only a pending request can be cancelled.");
    }
    await ctx.db.patch(args.requestId, {
      status: "cancelled",
      decidedAt: Date.now(),
      decidedBy: user._id,
      updatedAt: Date.now(),
    });
    return args.requestId;
  },
});

export const decline = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found.");
    // Server-side ownership check: being able to see a request ID is never
    // enough to decide it.
    if (request.ownerId !== user._id) {
      throw new ConvexError("You can only decline requests for your own tools.");
    }
    if (request.status !== "pending") {
      throw new ConvexError("Only a pending request can be declined.");
    }
    await ctx.db.patch(args.requestId, {
      status: "declined",
      decidedAt: Date.now(),
      decidedBy: user._id,
      updatedAt: Date.now(),
    });
    return args.requestId;
  },
});

export const approve = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found.");
    if (request.ownerId !== user._id) {
      throw new ConvexError("You can only approve requests for your own tools.");
    }
    if (request.status !== "pending") {
      throw new ConvexError("Only a pending request can be approved.");
    }

    const tool = await ctx.db.get(request.toolId);
    if (!tool || tool.status !== "active") {
      throw new ConvexError("That listing is no longer active.");
    }

    const activeLoan = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", request.toolId).eq("status", "active"),
      )
      .first();
    if (activeLoan) {
      throw new ConvexError("This tool already has an active loan.");
    }

    const approvedSiblings = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", request.toolId).eq("status", "approved"),
      )
      .collect();
    const overlaps = approvedSiblings.some(
      (sibling) =>
        sibling._id !== request._id &&
        dateRangesOverlap(
          sibling.startDate,
          sibling.endDate,
          request.startDate,
          request.endDate,
        ),
    );
    if (overlaps) {
      throw new ConvexError(
        "Another approved request already covers those dates.",
      );
    }

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      borrowRequestId: request._id,
      toolId: request.toolId,
      borrowerId: request.borrowerId,
      ownerId: request.ownerId,
      startDate: request.startDate,
      endDate: request.endDate,
      dueDate: request.endDate,
      status: "active",
      approvedAt: now,
      overdueReminderCount: 0,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.patch(request._id, {
      status: "approved",
      decidedAt: now,
      decidedBy: user._id,
      updatedAt: now,
    });
    // Reserving the tool immediately prevents a second approval race from
    // presenting it as available in the public catalogue.
    await ctx.db.patch(request.toolId, {
      isAvailable: false,
      updatedAt: now,
    });

    return loanId;
  },
});
