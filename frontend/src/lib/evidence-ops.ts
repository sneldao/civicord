export const WORKFLOW_STATUSES = [
  "unreviewed",
  "in-review",
  "waiting-recheck",
  "waiting-correction",
  "closed",
] as const;

export const DISPOSITIONS = [
  "uncertain",
  "routine-or-benign",
  "access-or-vantage-artifact",
  "evidence-lead",
  "exhibit-candidate",
  "correction-needed",
  "false-positive",
  "no-action-useful",
] as const;

export const FOLLOW_UP_KINDS = [
  "repeat-fetch",
  "manual-browser-inspection",
  "archive-comparison",
  "candidate-correction",
  "roster-steward-review",
  "journalist-review",
  "no-follow-up",
] as const;

export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];
export type Disposition = (typeof DISPOSITIONS)[number];
export type FollowUpKind = (typeof FOLLOW_UP_KINDS)[number];

export const REVIEW_CLASS_LABELS: Record<string, string> = {
  "newly-unreachable": "Newly unreachable",
  "domain-signal": "Domain signal",
  "restored-or-repointed": "Restored / repointed",
  "access-blocked": "Access blocked",
  "redirect-shift": "Redirect shift",
  "attestation-shift": "Attestation shift",
  "status-shift": "Status shift",
};

export const WORKFLOW_LABELS: Record<WorkflowStatus, string> = {
  unreviewed: "Unreviewed",
  "in-review": "In review",
  "waiting-recheck": "Waiting recheck",
  "waiting-correction": "Waiting correction",
  closed: "Closed",
};

export const DISPOSITION_LABELS: Record<Disposition, string> = {
  uncertain: "Uncertain",
  "routine-or-benign": "Routine / benign",
  "access-or-vantage-artifact": "Access or vantage artifact",
  "evidence-lead": "Evidence lead",
  "exhibit-candidate": "Exhibit candidate",
  "correction-needed": "Correction needed",
  "false-positive": "False positive",
  "no-action-useful": "No action useful",
};

export const FOLLOW_UP_LABELS: Record<FollowUpKind, string> = {
  "repeat-fetch": "Repeat fetch",
  "manual-browser-inspection": "Manual browser inspection",
  "archive-comparison": "Archive comparison",
  "candidate-correction": "Candidate correction",
  "roster-steward-review": "Roster steward review",
  "journalist-review": "Journalist review",
  "no-follow-up": "No follow-up",
};

export function defaultFollowUpKind(reviewClass: string): FollowUpKind {
  switch (reviewClass) {
    case "newly-unreachable":
    case "access-blocked":
    case "status-shift":
      return "repeat-fetch";
    case "domain-signal":
    case "redirect-shift":
      return "manual-browser-inspection";
    case "restored-or-repointed":
    case "attestation-shift":
      return "archive-comparison";
    default:
      return "manual-browser-inspection";
  }
}

export function defaultOperationalState(reviewClass: string): {
  workflowStatus: WorkflowStatus;
  disposition: Disposition;
  followUpKind: FollowUpKind;
  publicNote?: string;
} {
  return {
    workflowStatus: "unreviewed" as WorkflowStatus,
    disposition: "uncertain" as Disposition,
    followUpKind: defaultFollowUpKind(reviewClass),
  };
}

export function evidenceEventId(rowKey: string): string {
  return `evidence:${rowKey}`;
}
