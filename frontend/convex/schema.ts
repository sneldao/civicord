import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const nullableString = v.union(v.string(), v.null());
const nullableBoolean = v.union(v.boolean(), v.null());
const nullableNumber = v.union(v.number(), v.null());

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
    .index("by_importRunId_rowKey", ["importRunId", "rowKey"])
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

  stewards: defineTable({
    workosUserId: v.string(),
    email: v.string(),
    displayLabel: v.string(),
    role: v.union(v.literal("maintainer"), v.literal("steward")),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workosUserId", ["workosUserId"])
    .index("by_email", ["email"]),

  reviewStates: defineTable({
    eventId: v.id("evidenceEvents"),
    importRunId: v.string(),
    rowKey: v.string(),
    workflowStatus: workflowStatusValidator,
    disposition: dispositionValidator,
    publicNote: v.optional(v.string()),
    followUpKind: followUpKindValidator,
    stewardId: v.id("stewards"),
    updatedAt: v.number(),
    revision: v.number(),
  })
    .index("by_eventId", ["eventId"])
    .index("by_workflowStatus", ["workflowStatus"])
    .index("by_disposition", ["disposition"])
    .index("by_importRunId", ["importRunId"])
    .index("by_importRunId_workflowStatus", ["importRunId", "workflowStatus"]),

  reviewStateHistory: defineTable({
    eventId: v.id("evidenceEvents"),
    previousWorkflowStatus: v.optional(workflowStatusValidator),
    previousDisposition: v.optional(dispositionValidator),
    previousPublicNote: v.optional(v.string()),
    previousFollowUpKind: v.optional(followUpKindValidator),
    workflowStatus: workflowStatusValidator,
    disposition: dispositionValidator,
    publicNote: v.optional(v.string()),
    followUpKind: followUpKindValidator,
    previousRevision: v.number(),
    revision: v.number(),
    stewardId: v.id("stewards"),
    stewardLabel: v.string(),
    createdAt: v.number(),
  })
    .index("by_eventId", ["eventId"])
    .index("by_createdAt", ["createdAt"]),
});
