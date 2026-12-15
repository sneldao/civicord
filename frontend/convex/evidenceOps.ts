import { internalMutation, query } from "./_generated/server";
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";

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

const publicImportRunValidator = v.object({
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
  createdAt: v.number(),
});

const publicEvidenceEventValidator = v.object({
  importRunId: v.string(),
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
  evidenceRefs: v.object({
    artifactUri: v.string(),
    artifactHash: v.string(),
  }),
  importedAt: v.string(),
});

const paginatedEvidenceEventsValidator = v.object({
  page: v.array(publicEvidenceEventValidator),
  isDone: v.boolean(),
  continueCursor: v.string(),
  splitCursor: v.optional(v.union(v.string(), v.null())),
  pageStatus: v.optional(
    v.union(v.literal("SplitRecommended"), v.literal("SplitRequired"), v.null()),
  ),
});

function searchTextFor(row: {
  personName: string;
  party: string | null;
  post: string | null;
  url: string;
  finalUrl: string | null;
  sourceHost: string | null;
  currentHost: string | null;
}) {
  return [row.personName, row.party, row.post, row.url, row.finalUrl, row.sourceHost, row.currentHost]
    .filter((value): value is string => Boolean(value))
    .join(" ");
}

function toPublicImportRun(row: Doc<"importRuns">) {
  return {
    importRunId: row.importRunId,
    sourceRunId: row.sourceRunId,
    artifactUri: row.artifactUri,
    artifactHash: row.artifactHash,
    artifactGeneratedAt: row.artifactGeneratedAt,
    importedAt: row.importedAt,
    rowCount: row.rowCount,
    changedRowCount: row.changedRowCount,
    importerVersion: row.importerVersion,
    canonical: row.canonical,
    note: row.note,
    createdAt: row.createdAt,
  };
}

function toPublicEvidenceEvent(row: Doc<"evidenceEvents">) {
  return {
    importRunId: row.importRunId,
    rowKey: row.rowKey,
    personId: row.personId,
    personName: row.personName,
    party: row.party,
    post: row.post,
    url: row.url,
    finalUrl: row.finalUrl,
    sourceHost: row.sourceHost,
    currentHost: row.currentHost,
    priorStatus: row.priorStatus,
    currentStatus: row.currentStatus,
    priorFinalUrl: row.priorFinalUrl,
    priorRedirected: row.priorRedirected,
    currentRedirected: row.currentRedirected,
    priorNameFound: row.priorNameFound,
    currentNameFound: row.currentNameFound,
    transition: row.transition,
    reviewClass: row.reviewClass,
    score: row.score,
    checkedAt: row.checkedAt,
    statusCode: row.statusCode,
    charCount: row.charCount,
    elapsedMs: row.elapsedMs,
    error: row.error,
    hostChanged: row.hostChanged,
    finalChanged: row.finalChanged,
    redirectChanged: row.redirectChanged,
    reasons: row.reasons,
    rowHash: row.rowHash,
    evidenceRefs: row.evidenceRefs,
    importedAt: row.importedAt,
  };
}

function boundedPaginationOpts(opts: typeof paginationOptsValidator.type) {
  return {
    ...opts,
    numItems: Math.max(1, Math.min(opts.numItems, 100)),
    maximumRowsRead: Math.max(opts.numItems, Math.min(opts.maximumRowsRead ?? 200, 500)),
    maximumBytesRead: Math.min(opts.maximumBytesRead ?? 2_000_000, 4_000_000),
  };
}

export const upsertImportRun = internalMutation({
  args: importRunValidator,
  returns: v.object({
    id: v.id("importRuns"),
    inserted: v.boolean(),
    unchanged: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("importRuns")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .unique();

    if (existing) {
      if (existing.artifactHash !== args.artifactHash || existing.rowCount !== args.rowCount) {
        throw new Error(
          `Conflicting immutable import run ${args.importRunId}: existing artifact ${existing.artifactHash} with ${existing.rowCount} rows`,
        );
      }
      return { id: existing._id, inserted: false, unchanged: true };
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
  returns: v.object({
    importRunId: v.string(),
    received: v.number(),
    inserted: v.number(),
    skipped: v.number(),
    repaired: v.number(),
    conflicts: v.array(v.string()),
  }),
  handler: async (ctx, args) => {
    const importRun = await ctx.db
      .query("importRuns")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .unique();
    if (!importRun) throw new Error(`Unknown import run: ${args.importRunId}`);

    const incrementClassCount = async (reviewClass: string) => {
      const existing = await ctx.db
        .query("evidenceClassCounts")
        .withIndex("by_importRunId_reviewClass", (q) =>
          q.eq("importRunId", args.importRunId).eq("reviewClass", reviewClass),
        )
        .unique();
      if (existing) {
        await ctx.db.patch(existing._id, { count: existing.count + 1, updatedAt: Date.now() });
      } else {
        await ctx.db.insert("evidenceClassCounts", {
          importRunId: args.importRunId,
          reviewClass,
          count: 1,
          updatedAt: Date.now(),
        });
      }
    };

    let inserted = 0;
    let skipped = 0;
    let repaired = 0;
    const conflicts: string[] = [];

    for (const row of args.rows) {
      const searchText = searchTextFor(row);
      const existing = await ctx.db
        .query("evidenceEvents")
        .withIndex("by_rowKey", (q) => q.eq("rowKey", row.rowKey))
        .unique();

      if (existing) {
        if (existing.rowHash !== row.rowHash) {
          conflicts.push(row.rowKey);
          continue;
        }

        const patch: { searchText?: string; countedInClassTotals?: boolean } = {};
        if (existing.searchText !== searchText) patch.searchText = searchText;
        if (!existing.countedInClassTotals) {
          patch.countedInClassTotals = true;
          await incrementClassCount(row.reviewClass);
        }
        if (Object.keys(patch).length > 0) {
          await ctx.db.patch(existing._id, patch);
          repaired += 1;
        }
        skipped += 1;
        continue;
      }

      await ctx.db.insert("evidenceEvents", {
        ...row,
        importRunId: args.importRunId,
        searchText,
        countedInClassTotals: true,
        evidenceRefs: {
          artifactUri: importRun.artifactUri,
          artifactHash: importRun.artifactHash,
        },
        importedAt: importRun.importedAt,
      });
      await incrementClassCount(row.reviewClass);
      inserted += 1;
    }

    return {
      importRunId: args.importRunId,
      received: args.rows.length,
      inserted,
      skipped,
      repaired,
      conflicts,
    };
  },
});

export const getImportRun = query({
  args: { importRunId: v.string() },
  returns: v.union(publicImportRunValidator, v.null()),
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("importRuns")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .unique();
    return row ? toPublicImportRun(row) : null;
  },
});

export const getEvidenceEvent = query({
  args: { rowKey: v.string() },
  returns: v.union(publicEvidenceEventValidator, v.null()),
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("evidenceEvents")
      .withIndex("by_rowKey", (q) => q.eq("rowKey", args.rowKey))
      .unique();
    return row ? toPublicEvidenceEvent(row) : null;
  },
});

export const listEvidenceEvents = query({
  args: {
    importRunId: v.string(),
    reviewClass: v.optional(nullableString),
    limit: v.optional(v.number()),
  },
  returns: v.array(publicEvidenceEventValidator),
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
    return rows.map(toPublicEvidenceEvent);
  },
});

export const paginateEvidenceEvents = query({
  args: {
    importRunId: v.string(),
    reviewClass: v.optional(nullableString),
    search: v.optional(nullableString),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginatedEvidenceEventsValidator,
  handler: async (ctx, args) => {
    const reviewClass = args.reviewClass || null;
    const search = args.search?.trim() || "";
    const paginationOpts = boundedPaginationOpts(args.paginationOpts);

    const result = search
      ? await ctx.db
          .query("evidenceEvents")
          .withSearchIndex("search_text", (q) => {
            const scoped = q.search("searchText", search).eq("importRunId", args.importRunId);
            return reviewClass ? scoped.eq("reviewClass", reviewClass) : scoped;
          })
          .paginate(paginationOpts)
      : reviewClass
        ? await ctx.db
            .query("evidenceEvents")
            .withIndex("by_importRunId_reviewClass", (q) =>
              q.eq("importRunId", args.importRunId).eq("reviewClass", reviewClass),
            )
            .paginate(paginationOpts)
        : await ctx.db
            .query("evidenceEvents")
            .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
            .paginate(paginationOpts);

    return {
      ...result,
      page: result.page.map(toPublicEvidenceEvent),
    };
  },
});

export const reviewClassCounts = query({
  args: { importRunId: v.string() },
  returns: v.object({
    importRunId: v.string(),
    total: v.number(),
    counts: v.record(v.string(), v.number()),
  }),
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("evidenceClassCounts")
      .withIndex("by_importRunId", (q) => q.eq("importRunId", args.importRunId))
      .take(64);
    const counts: Record<string, number> = {};
    let total = 0;
    for (const row of rows) {
      counts[row.reviewClass] = row.count;
      total += row.count;
    }
    return { importRunId: args.importRunId, total, counts };
  },
});
