import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const nullableString = v.union(v.string(), v.null());
const nullableBoolean = v.union(v.boolean(), v.null());
const nullableNumber = v.union(v.number(), v.null());

export default defineSchema({
  importRuns: defineTable({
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
  }).index("by_importRunId", ["importRunId"]),

  evidenceEvents: defineTable({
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
    searchText: v.optional(v.string()),
    countedInClassTotals: v.optional(v.boolean()),
    evidenceRefs: v.object({
      artifactUri: v.string(),
      artifactHash: v.string(),
    }),
    importedAt: v.string(),
  })
    .index("by_importRunId", ["importRunId"])
    .index("by_importRunId_reviewClass", ["importRunId", "reviewClass"])
    .index("by_rowKey", ["rowKey"])
    .searchIndex("search_text", {
      searchField: "searchText",
      filterFields: ["importRunId", "reviewClass"],
    }),

  evidenceClassCounts: defineTable({
    importRunId: v.string(),
    reviewClass: v.string(),
    count: v.number(),
    updatedAt: v.number(),
  })
    .index("by_importRunId", ["importRunId"])
    .index("by_importRunId_reviewClass", ["importRunId", "reviewClass"]),
});
