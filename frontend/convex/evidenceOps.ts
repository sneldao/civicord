import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";

const nullableString = v.union(v.string(), v.null());
const nullableBoolean = v.union(v.boolean(), v.null());
const nullableNumber = v.union(v.number(), v.null());

const importRunValidator = v.object({
  importRunId: v.string(),
  sourceRunId: v.string(),
  artifactUri: v.string(),
  artifactHash: v.string(),
  artifactGeneratedAt: v.string(),
  importedAt: v.string(),
  rowCount: v.number(),
  changedRowCount: v.number(),
  importerVersion: v.string(),
  canonical: v.boolean(),
  note: v.string(),
});

const evidenceEventValidator = v.object({
  rowKey: v.string(),
  personId: v.string(),
  personName: v.string(),
  party: nullableString,
  post: nullableString,
  url: v.string(),
  finalUrl: nullableString,
  sourceHost: nullableString,
  currentHost: nullableString,
  priorStatus: v.string(),
  currentStatus: v.string(),
  priorFinalUrl: nullableString,
  priorRedirected: nullableBoolean,
  currentRedirected: nullableBoolean,
  priorNameFound: nullableBoolean,
  currentNameFound: nullableBoolean,
  transition: v.string(),
  reviewClass: v.string(),
  score: v.number(),
  checkedAt: v.string(),
  statusCode: nullableNumber,
  charCount: nullableNumber,
  elapsedMs: nullableNumber,
  error: nullableString,
  hostChanged: v.boolean(),
  finalChanged: v.boolean(),
  redirectChanged: v.boolean(),
  reasons: v.array(v.string()),
  rowHash: v.string(),
});

export const upsertImportRun = internalMutation({
  args: importRunValidator,
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("importRuns")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .unique();

    if (existing) {
      const unchanged = existing.artifactHash === args.artifactHash && existing.rowCount === args.rowCount;
      return { id: existing._id, inserted: false, unchanged };
    }

    const id = await ctx.db.insert("importRuns", {
      ...args,
      createdAt: Date.now(),
    });
    return { id, inserted: true, unchanged: false };
  },
});

export const importEvidenceEvents = internalMutation({
  args: {
    importRunId: v.string(),
    rows: v.array(evidenceEventValidator),
  },
  handler: async (ctx, args) => {
    const importRun = await ctx.db
      .query("importRuns")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .unique();
    if (!importRun) throw new Error(`Unknown import run: ${args.importRunId}`);

    const existingRows = await ctx.db
      .query("evidenceEvents")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .collect();
    const existingByKey = new Map(existingRows.map((row) => [row.rowKey, row]));

    let inserted = 0;
    let skipped = 0;
    const conflicts: string[] = [];

    for (const row of args.rows) {
      const existing = existingByKey.get(row.rowKey);
      if (existing) {
        if (existing.rowHash === row.rowHash) skipped += 1;
        else conflicts.push(row.rowKey);
        continue;
      }
      await ctx.db.insert("evidenceEvents", {
        ...row,
        importRunId: args.importRunId,
        evidenceRefs: {
          artifactUri: importRun.artifactUri,
          artifactHash: importRun.artifactHash,
        },
        importedAt: importRun.importedAt,
      });
      inserted += 1;
    }

    return {
      importRunId: args.importRunId,
      received: args.rows.length,
      inserted,
      skipped,
      conflicts,
    };
  },
});

export const getImportRun = query({
  args: { importRunId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("importRuns")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .unique();
  },
});

export const getEvidenceEvent = query({
  args: { rowKey: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("evidenceEvents")
      .withIndex("by_rowKey", (q) => q.eq("rowKey", args.rowKey))
      .unique();
  },
});

export const listEvidenceEvents = query({
  args: {
    importRunId: v.string(),
    reviewClass: v.optional(nullableString),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.max(1, Math.min(args.limit ?? 100, 500));
    const rows = args.reviewClass
      ? await ctx.db
          .query("evidenceEvents")
          .withIndex("by_importRunId_reviewClass", (q) =>
            q.eq("importRunId", args.importRunId).eq("reviewClass", args.reviewClass!),
          )
          .take(limit)
      : await ctx.db
          .query("evidenceEvents")
          .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
          .take(limit);
    return rows;
  },
});

export const reviewClassCounts = query({
  args: { importRunId: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("evidenceEvents")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .collect();
    const counts: Record<string, number> = {};
    for (const row of rows) counts[row.reviewClass] = (counts[row.reviewClass] ?? 0) + 1;
    return { importRunId: args.importRunId, total: rows.length, counts };
  },
});
