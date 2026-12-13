"use node";

import { createHmac } from "node:crypto";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

/**
 * Sends the borrow-request event to n8n with an HMAC-SHA256 signature.
 * n8n verifies the signature before sending any email, and the Convex outbox
 * row is only marked sent after n8n returns a successful response, so a
 * retry can safely reuse the same eventKey.
 */
export const dispatchBorrowRequestNotification = internalAction({
  args: { borrowRequestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const webhookUrl = process.env.N8N_BORROW_REQUEST_WEBHOOK_URL;
    const secret = process.env.N8N_WEBHOOK_SECRET;
    if (!webhookUrl || !secret) {
      return { skipped: true, reason: "n8n webhook is not configured" };
    }

    const payload = await ctx.runQuery(
      internal.integrationsData.getBorrowRequestNotification,
      { borrowRequestId: args.borrowRequestId },
    );
    if (!payload) return { skipped: true, reason: "notification payload unavailable" };
    if (payload.eventStatus === "sent") return { skipped: true, reason: "already sent" };

    const body = {
      eventKey: payload.eventKey,
      type: "borrow_request_created",
      occurredAt: new Date().toISOString(),
      data: {
        borrowRequestId: payload.borrowRequestId,
        toolName: payload.toolName,
        toolCategory: payload.toolCategory,
        borrowerDisplayName: payload.borrowerDisplayName,
        ownerEmail: payload.ownerEmail,
        startDate: payload.startDate,
        endDate: payload.endDate,
        message: payload.message ?? null,
      },
    };
    const rawBody = JSON.stringify(body);
    const signature = createHmac("sha256", secret).update(rawBody).digest("hex");

    await ctx.runMutation(internal.integrationsData.recordNotificationAttempt, {
      borrowRequestId: args.borrowRequestId,
    });

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-event-key": payload.eventKey,
          "x-lendloop-signature": signature,
        },
        body: rawBody,
      });
      if (!response.ok) {
        throw new Error(`n8n returned HTTP ${response.status}`);
      }
    } catch (error) {
      await ctx.runMutation(internal.integrationsData.markNotificationFailed, {
        borrowRequestId: args.borrowRequestId,
        error: error instanceof Error ? error.message : "Unknown webhook error",
      });
      return { sent: false };
    }

    await ctx.runMutation(internal.integrationsData.markNotificationSent, {
      borrowRequestId: args.borrowRequestId,
    });
    return { sent: true };
  },
});
