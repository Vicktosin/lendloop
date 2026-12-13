import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin, requireCurrentUser, todayUtc } from "./lib/auth";

function isOverdue(loan: {
  status: "active" | "returned";
  dueDate: string;
}): boolean {
  return loan.status === "active" && loan.dueDate < todayUtc();
}

/** Loans where the signed-in user is borrower OR owner. Nobody else's. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);

    const [asBorrower, asOwner] = await Promise.all([
      ctx.db
        .query("loans")
        .withIndex("by_borrower_status", (q) => q.eq("borrowerId", user._id))
        .order("desc")
        .take(200),
      ctx.db
        .query("loans")
        .withIndex("by_owner_status", (q) => q.eq("ownerId", user._id))
        .order("desc")
        .take(200),
    ]);

    const loans = [...asBorrower, ...asOwner].sort(
      (a, b) => b.createdAt - a.createdAt,
    );

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, borrower, owner] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
          ctx.db.get(loan.ownerId),
        ]);
        return {
          ...loan,
          isOverdue: isOverdue(loan),
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "",
          borrowerDisplayName: borrower?.displayName ?? "LendLoop member",
          ownerDisplayName: owner?.displayName ?? "LendLoop member",
          borrowerIsTrustedLender: borrower?.isTrustedLender ?? false,
          ownerIsTrustedLender: owner?.isTrustedLender ?? false,
          viewerIsBorrower: loan.borrowerId === user._id,
        };
      }),
    );
  },
});

/**
 * Either participant (borrower or owner) may confirm the return. An unrelated
 * signed-in user — and even an admin who is not a participant — cannot.
 */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new ConvexError("Loan not found.");
    if (loan.borrowerId !== user._id && loan.ownerId !== user._id) {
      throw new ConvexError("Only the borrower or owner can mark this loan returned.");
    }
    if (loan.status === "returned") return args.loanId; // Idempotent.

    const now = Date.now();
    await ctx.db.patch(args.loanId, {
      status: "returned",
      returnedAt: now,
      returnedBy: user._id,
      updatedAt: now,
    });

    const otherActiveLoan = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", loan.toolId).eq("status", "active"),
      )
      .first();
    const tool = await ctx.db.get(loan.toolId);
    if (!otherActiveLoan && tool && tool.status === "active") {
      await ctx.db.patch(loan.toolId, {
        isAvailable: true,
        updatedAt: now,
      });
    }

    return args.loanId;
  },
});

/** Admin oversight view: every loan, with no email addresses included. */
export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").order("desc").take(500);

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, borrower, owner] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
          ctx.db.get(loan.ownerId),
        ]);
        return {
          ...loan,
          isOverdue: isOverdue(loan),
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "",
          borrowerDisplayName: borrower?.displayName ?? "LendLoop member",
          ownerDisplayName: owner?.displayName ?? "LendLoop member",
        };
      }),
    );
  },
});
