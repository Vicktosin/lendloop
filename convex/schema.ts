import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const role = v.union(v.literal("user"), v.literal("admin"));

export default defineSchema({
  users: defineTable({
    clerkUserId: v.string(),
    displayName: v.optional(v.string()),
    // Stored only so server-side notification flows can reach the account
    // owner. Normal application queries never return another user's email.
    email: v.optional(v.string()),
    role,
    isTrustedLender: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_user_id", ["clerkUserId"])
    .index("by_role", ["role"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: v.string(),
    description: v.optional(v.string()),
    condition: v.optional(v.string()),
    isAvailable: v.boolean(),
    status: v.union(v.literal("active"), v.literal("removed")),
    removedAt: v.optional(v.number()),
    removedBy: v.optional(v.id("users")),
    removalReason: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_status_availability", ["status", "isAvailable"])
    .index("by_category_status_availability", [
      "category",
      "status",
      "isAvailable",
    ])
    .searchIndex("search_name", {
      searchField: "name",
      filterFields: ["category", "status", "isAvailable"],
    }),

  borrowRequests: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    // Denormalised from the tool so incoming-request queries and ownership
    // checks do not need a second table read on every row.
    ownerId: v.id("users"),
    startDate: v.string(), // YYYY-MM-DD
    endDate: v.string(), // YYYY-MM-DD, inclusive
    message: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("cancelled"),
    ),
    decidedAt: v.optional(v.number()),
    decidedBy: v.optional(v.id("users")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_borrower_status", ["borrowerId", "status"])
    .index("by_owner_status", ["ownerId", "status"])
    .index("by_tool_status", ["toolId", "status"])
    .index("by_status_created", ["status", "createdAt"]),

  loans: defineTable({
    borrowRequestId: v.id("borrowRequests"),
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    ownerId: v.id("users"),
    startDate: v.string(), // YYYY-MM-DD
    endDate: v.string(), // YYYY-MM-DD, inclusive
    dueDate: v.string(), // Same value as endDate; named for reminder queries.
    status: v.union(v.literal("active"), v.literal("returned")),
    approvedAt: v.number(),
    returnedAt: v.optional(v.number()),
    returnedBy: v.optional(v.id("users")),
    lastOverdueReminderOn: v.optional(v.string()), // YYYY-MM-DD
    overdueReminderCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_request", ["borrowRequestId"])
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower_status", ["borrowerId", "status"])
    .index("by_owner_status", ["ownerId", "status"])
    .index("by_status_due_date", ["status", "dueDate"]),

  // Integration outbox / receipt log. eventKey is the idempotency key shared
  // with n8n, e.g. "borrow-request:<requestId>" or
  // "overdue:<loanId>:<YYYY-MM-DD>".
  webhookEvents: defineTable({
    eventKey: v.string(),
    type: v.union(
      v.literal("borrow_request_created"),
      v.literal("overdue_reminder"),
    ),
    borrowRequestId: v.optional(v.id("borrowRequests")),
    loanId: v.optional(v.id("loans")),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed"),
    ),
    attempts: v.number(),
    lastError: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_event_key", ["eventKey"])
    .index("by_status_type", ["status", "type"]),
});
