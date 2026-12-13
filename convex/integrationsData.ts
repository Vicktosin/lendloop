import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { assertDateString } from "./lib/auth";

/**
 * Internal-only payload for the borrow-request notification. This is the one
 * place an owner's email leaves the database, and it is not a public
 * function: only other Convex functions (the scheduled action below) can
 * call it.
 */
export const getBorrowRequestNotification = internalQuery({
  args: { borrowRequestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const request = await ctx.db.get(args.borrowRequestId);
    if (!request) return null;

    const [tool, borrower, owner, event] = await Promise.all([
      ctx.db.get(request.toolId),
      ctx.db.get(request.borrowerId),
      ctx.db.get(request.ownerId),
      ctx.db
        .query("webhookEvents")
        .withIndex("by_event_key", (q) =>
          q.eq("eventKey", `borrow-request:${args.borrowRequestId}`),
        )
        .unique(),
    ]);

    if (!tool || !owner?.email) return null;

    return {
      eventKey: `borrow-request:${args.borrowRequestId}`,
      eventStatus: event?.status ?? "pending",
      borrowRequestId: request._id,
      toolName: tool.name,
      toolCategory: tool.category,
      borrowerDisplayName: borrower?.displayName ?? "A LendLoop member",
      ownerEmail: owner.email,
      startDate: request.startDate,
      endDate: request.endDate,
      message: request.message,
    };
  },
});

export const recordNotificationAttempt = internalMutation({
  args: { borrowRequestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const event = await ctx.db
      .query("webhookEvents")
      .withIndex("by_event_key", (q) =>
        q.eq("eventKey", `borrow-request:${args.borrowRequestId}`),
      )
      .unique();
    if (!event) throw new ConvexError("Notification event not found.");
    await ctx.db.patch(event._id, {
      attempts: event.attempts + 1,
      updatedAt: Date.now(),
    });
  },
});

export const markNotificationSent = internalMutation({
  args: { borrowRequestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const event = await ctx.db
      .query("webhookEvents")
      .withIndex("by_event_key", (q) =>
        q.eq("eventKey", `borrow-request:${args.borrowRequestId}`),
      )
      .unique();
    if (!event || event.status === "sent") return false;
    await ctx.db.patch(event._id, {
      status: "sent",
      sentAt: Date.now(),
      lastError: undefined,
      updatedAt: Date.now(),
    });
    return true;
  },
});

export const markNotificationFailed = internalMutation({
  args: {
    borrowRequestId: v.id("borrowRequests"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const event = await ctx.db
      .query("webhookEvents")
      .withIndex("by_event_key", (q) =>
        q.eq("eventKey", `borrow-request:${args.borrowRequestId}`),
      )
      .unique();
    if (!event || event.status === "sent") return false;
    await ctx.db.patch(event._id, {
      status: "failed",
      lastError: args.error.slice(0, 500),
      updatedAt: Date.now(),
    });
    return true;
  },
});


/**
 * Candidate list for the daily n8n overdue workflow. Internal only: borrower
 * emails are included for delivery and must never be exposed through the
 * public app API. The per-day eventKey + lastOverdueReminderOn check make
 * the workflow's write-back idempotent.
 */
export const listOverdueReminderCandidates = internalQuery({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    assertDateString(args.date, "Reminder date");
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_due_date", (q) =>
        q.eq("status", "active").lt("dueDate", args.date),
      )
      .collect();

    const dueLoans = loans.filter(
      (loan) => loan.lastOverdueReminderOn !== args.date,
    );

    return await Promise.all(
      dueLoans.map(async (loan) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
        ]);
        if (!tool || !borrower?.email) return null;
        return {
          eventKey: `overdue:${loan._id}:${args.date}`,
          loanId: loan._id,
          date: args.date,
          toolName: tool.name,
          borrowerDisplayName: borrower.displayName ?? "LendLoop member",
          borrowerEmail: borrower.email,
          dueDate: loan.dueDate,
        };
      }),
    ).then((rows) => rows.filter((row) => row !== null));
  },
});

export const markOverdueReminderSent = internalMutation({
  args: {
    loanId: v.id("loans"),
    date: v.string(),
    eventKey: v.string(),
  },
  handler: async (ctx, args) => {
    assertDateString(args.date, "Reminder date");
    const expectedKey = `overdue:${args.loanId}:${args.date}`;
    if (args.eventKey !== expectedKey) {
      throw new ConvexError("eventKey does not match the loan and date.");
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new ConvexError("Loan not found.");
    if (loan.status === "returned" || loan.lastOverdueReminderOn === args.date) {
      return { updated: false, reason: "already recorded or loan closed" };
    }

    const now = Date.now();
    await ctx.db.patch(args.loanId, {
      lastOverdueReminderOn: args.date,
      overdueReminderCount: loan.overdueReminderCount + 1,
      updatedAt: now,
    });

    const existingEvent = await ctx.db
      .query("webhookEvents")
      .withIndex("by_event_key", (q) => q.eq("eventKey", args.eventKey))
      .unique();
    if (existingEvent) {
      await ctx.db.patch(existingEvent._id, {
        status: "sent",
        attempts: existingEvent.attempts + 1,
        sentAt: now,
        lastError: undefined,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("webhookEvents", {
        eventKey: args.eventKey,
        type: "overdue_reminder",
        loanId: args.loanId,
        status: "sent",
        attempts: 1,
        sentAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    return { updated: true };
  },
});

export const recordOverdueReminderFailure = internalMutation({
  args: {
    loanId: v.id("loans"),
    date: v.string(),
    eventKey: v.string(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    assertDateString(args.date, "Reminder date");
    const now = Date.now();
    const existingEvent = await ctx.db
      .query("webhookEvents")
      .withIndex("by_event_key", (q) => q.eq("eventKey", args.eventKey))
      .unique();

    if (existingEvent) {
      if (existingEvent.status === "sent") return false;
      await ctx.db.patch(existingEvent._id, {
        status: "failed",
        attempts: existingEvent.attempts + 1,
        lastError: args.error.slice(0, 500),
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("webhookEvents", {
        eventKey: args.eventKey,
        type: "overdue_reminder",
        loanId: args.loanId,
        status: "failed",
        attempts: 1,
        lastError: args.error.slice(0, 500),
        createdAt: now,
        updatedAt: now,
      });
    }
    return true;
  },
});
