import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireSteward } from "./stewards";

const workflowStatusValidator = v.union(
  v.literal("unreviewed"),
  v.literal("in-review"),
  v.literal("waiting-recheck"),
  v.literal("waiting-correction"),
  v.literal("closed"),
);

const dispositionValidator = v.union(
  v.literal("uncertain"),
  v.literal("routine-or-benign"),
  v.literal("access-or-vantage-artifact"),
  v.literal("evidence-lead"),
  v.literal("exhibit-candidate"),
  v.literal("correction-needed"),
  v.literal("false-positive"),
  v.literal("no-action-useful"),
);

const followUpKindValidator = v.union(
  v.literal("repeat-fetch"),
  v.literal("manual-browser-inspection"),
  v.literal("archive-comparison"),
  v.literal("candidate-correction"),
  v.literal("roster-steward-review"),
  v.literal("journalist-review"),
  v.literal("no-follow-up"),
);

const MAX_NOTE_LENGTH = 500;

/**
 * Record a steward's operational judgement for one evidence event.
 * Authentication alone is never sufficient: the caller must hold an active
 * steward seat. The state patch and the append-only history insert commit in
 * the same transaction. Evidence events themselves are never modified —
 * review state is downstream operational judgement, public by default.
 */
export const setReviewState = mutation({
  args: {
    importRunId: v.string(),
    rowKey: v.string(),
    workflowStatus: workflowStatusValidator,
    disposition: dispositionValidator,
    publicNote: v.optional(v.string()),
    followUpKind: followUpKindValidator,
    expectedRevision: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const steward = await requireSteward(ctx);
    const event = await ctx.db
      .query("evidenceEvents")
      .withIndex("by_importRunId_rowKey", (q) =>
        q.eq("importRunId", args.importRunId).eq("rowKey", args.rowKey),
      )
      .unique();
    if (!event) {
      throw new Error("evidence event not found");
    }
    const note = args.publicNote?.trim() ? args.publicNote.trim().slice(0, MAX_NOTE_LENGTH) : undefined;
    const existing = await ctx.db
      .query("reviewStates")
      .withIndex("by_eventId", (q) => q.eq("eventId", event._id))
      .unique();
    if (existing) {
      if (args.expectedRevision === undefined) {
        throw new Error("expectedRevision is required when updating an existing review state");
      }
      if (args.expectedRevision !== existing.revision) {
        throw new Error(
          `revision conflict: state is at revision ${existing.revision}, you sent ${args.expectedRevision} — refresh and reapply`,
        );
      }
    }
    const now = Date.now();
    const revision = (existing?.revision ?? 0) + 1;
    if (existing) {
      await ctx.db.patch(existing._id, {
        workflowStatus: args.workflowStatus,
        disposition: args.disposition,
        publicNote: note,
        followUpKind: args.followUpKind,
        stewardId: steward._id,
        updatedAt: now,
        revision,
      });
    } else {
      await ctx.db.insert("reviewStates", {
        eventId: event._id,
        importRunId: event.importRunId,
        rowKey: event.rowKey,
        workflowStatus: args.workflowStatus,
        disposition: args.disposition,
        publicNote: note,
        followUpKind: args.followUpKind,
        stewardId: steward._id,
        updatedAt: now,
        revision,
      });
    }
    await ctx.db.insert("reviewStateHistory", {
      eventId: event._id,
      previousWorkflowStatus: existing?.workflowStatus,
      previousDisposition: existing?.disposition,
      previousPublicNote: existing?.publicNote,
      previousFollowUpKind: existing?.followUpKind,
      workflowStatus: args.workflowStatus,
      disposition: args.disposition,
      publicNote: note,
      followUpKind: args.followUpKind,
      previousRevision: existing?.revision ?? 0,
      revision,
      stewardId: steward._id,
      stewardLabel: steward.displayLabel,
      createdAt: now,
    });
    return { revision, updatedAt: now };
  },
});

/**
 * Public: all current review states for one import run. States are public
 * operational judgement by design — sunlight is the default.
 */
export const listReviewStates = query({
  args: { importRunId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("reviewStates")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .collect();
    return rows.map((row) => ({
      eventId: row.eventId,
      rowKey: row.rowKey,
      workflowStatus: row.workflowStatus,
      disposition: row.disposition,
      publicNote: row.publicNote ?? null,
      followUpKind: row.followUpKind,
      updatedAt: row.updatedAt,
      revision: row.revision,
    }));
  },
});

/** Public: queue progress counts for one import run. */
export const reviewProgress = query({
  args: { importRunId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("reviewStates")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .collect();
    const byWorkflowStatus: Record<string, number> = {};
    const byDisposition: Record<string, number> = {};
    for (const row of rows) {
      byWorkflowStatus[row.workflowStatus] = (byWorkflowStatus[row.workflowStatus] ?? 0) + 1;
      byDisposition[row.disposition] = (byDisposition[row.disposition] ?? 0) + 1;
    }
    return {
      reviewed: rows.length,
      byWorkflowStatus,
      byDisposition,
    };
  },
});

/** Public: newest-first operational decision feed. */
export const listRecentReviewActivity = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 25, 1), 100);
    const rows = await ctx.db
      .query("reviewStateHistory")
      .withIndex("by_createdAt")
      .order("desc")
      .take(limit);
    return rows.map((row) => ({
      eventId: row.eventId,
      workflowStatus: row.workflowStatus,
      disposition: row.disposition,
      publicNote: row.publicNote ?? null,
      followUpKind: row.followUpKind,
      revision: row.revision,
      stewardLabel: row.stewardLabel,
      createdAt: row.createdAt,
    }));
  },
});
