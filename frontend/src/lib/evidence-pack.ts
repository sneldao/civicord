import { createHash } from "node:crypto";
import {
  AUDIT_DATE,
  RECORD_ORIGIN,
  candidateCitation,
  describeWebsite,
  statusLabels,
} from "./record-copy.ts";
import {
  AUDIT_LABEL,
  PAIRING_GAP,
  SCRAPE_LABEL,
  beforeAfterPairs,
  formatSnapshotTs,
  unmatchedAdditions,
} from "./change-feed.ts";
import { scopeExplanation } from "./walkback.ts";

type StableValue = null | boolean | number | string | StableValue[] | { [key: string]: StableValue };

function stable(value: unknown): StableValue {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, stable((value as Record<string, unknown>)[key])]),
    );
  }
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  if (["string", "number", "boolean"].includes(typeof value) || value === null) {
    return value as StableValue;
  }
  return String(value);
}

/** Content digest of the exact diff object used for this pack, for comparison
 * against a copied excerpt later. It is not a cryptographic proof of the live
 * page or of campaign intent. */
export function sourceDigest(value: unknown): string {
  return `sha256:${createHash("sha256").update(JSON.stringify(stable(value))).digest("hex")}`;
}

function quote(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
}

function bullet(lines: string[]): string[] {
  return lines.filter(Boolean).map((line) => `- ${line}`);
}

const OPERATIONAL_STATUS_LABELS: Record<string, string> = {
  live: "responding",
  http_error: "HTTP error",
  dns_error: "DNS failure",
  connection_error: "connection failed",
  timeout: "timed out",
  robot_denied: "robots denied",
  ssl_error: "SSL error",
  other_error: "other error",
  unaudited: "not audited",
};

function operationalStatusLabel(status: unknown): string {
  const key = typeof status === "string" ? status : "";
  return OPERATIONAL_STATUS_LABELS[key] ?? key ?? "not recorded";
}

function refreshLines(refresh: any, checkedLabel: string, covered = true): string[] {
  if (!refresh) {
    return [
      covered
        ? "No operational refresh movement was recorded for this record in the December 2026 distributed recheck. That absence is not evidence that page wording, ownership or campaign intent stayed unchanged."
        : "This record was not covered by the December 2026 distributed operational recheck.",
    ];
  }
  return bullet([
    `Checked: ${checkedLabel}.`,
    `Fetch-state movement: ${operationalStatusLabel(refresh.priorStatus)} → ${operationalStatusLabel(refresh.currentStatus)}.`,
    `Final URL at fetch: ${refresh.finalUrl || "unresolved"}.`,
    `HTTP result: ${refresh.statusCode ? `HTTP ${refresh.statusCode}` : refresh.error || "no HTTP status returned"}.`,
    `Movement notes: ${refresh.reasons?.length ? refresh.reasons.join("; ") : "fetch-state change recorded"}.`,
  ]);
}

export interface EvidencePackInput {
  person: any;
  claimDiff?: any;
  contentDiff?: any;
  refresh?: any;
  refreshCheckedLabel?: string;
  refreshCovered?: boolean;
}

/** A plain-text evidence pack a reporter or reviewer can paste into notes,
 * an editor query, or a fact-checking file. It preserves exact wording and
 * dates while keeping the epistemic limits attached to the evidence. */
export function buildEvidencePackMarkdown(input: EvidencePackInput): string {
  const { person, claimDiff, contentDiff, refresh } = input;
  const recordUrl = `${RECORD_ORIGIN}/candidates/${encodeURIComponent(person.id)}`;
  const pairs = beforeAfterPairs(person.id, person.name, claimDiff);
  const additions = unmatchedAdditions(claimDiff);
  const checkedLabel = input.refreshCheckedLabel || "15 December 2026";
  const sections: string[] = [];

  sections.push(
    `# Civicord evidence pack — ${person.name}`,
    "",
    `Stable public record: ${recordUrl}`,
    `Democracy Club person ID: ${person.id}`,
    `Evidence basis: Campaign Lab April 2025 scrape; Civicord HTTP audit ${AUDIT_LABEL}.`,
    input.refreshCovered === false
      ? `Operational recheck context: the distributed ${checkedLabel} pass did not cover this record.`
      : `Operational recheck context: distributed pass ${checkedLabel}; row-specific movement is described below.`,
    "Use this as dated observation evidence. It is not a live check, not a complete archived page, and not evidence of intent.",
  );

  const parties = [...new Set(person.websites.flatMap((w: any) => w.parties ?? []))].filter(Boolean);
  const elections = [...new Set(person.websites.flatMap((w: any) => w.elections ?? []))].filter(Boolean);
  const posts = [...new Set(person.websites.flatMap((w: any) => w.posts ?? []))].filter(Boolean);
  const contextLines = [
    parties.length ? `Party or affiliation evidence in the roster: ${parties.join("; ")}.` : "",
    elections.length ? `Election evidence in the roster: ${elections.join("; ")}.` : "",
    posts.length ? `Electoral area evidence in the roster: ${posts.join("; ")}.` : "",
  ].filter(Boolean);
  if (contextLines.length) {
    sections.push("", "## Record context", "", ...bullet(contextLines));
  }

  sections.push(
    "",
    "## HTTP observations",
    "",
    ...person.websites.flatMap((website: any) => {
      const lines = [describeWebsite(website)];
      if (!website.audit) return lines;
      if (website.audit.statusClass) {
        lines.push(`Audit date: ${AUDIT_DATE}; result label: ${statusLabels[website.audit.statusClass] ?? website.audit.statusClass}.`);
      }
      return lines;
    }),
  );

  if (pairs.length) {
    sections.push("", "## Before/after wording evidence", "");
    for (const [index, pair] of pairs.entries()) {
      sections.push(
        `### Wording observation ${index + 1}`,
        "",
        `URL compared: ${pair.url}`,
        `Before (${pair.beforeLabel} scrape):`,
        "",
        quote(pair.beforeText),
        "",
        `After (${pair.afterLabel} homepage fetch): not found on that homepage.`,
        `Pairing limit: ${PAIRING_GAP}`,
        scopeExplanation(pair.scopeNote),
        pair.topics.length ? `Topic tags (derived review aids, not evidence): ${pair.topics.join(", ")}.` : "",
      );
    }
  } else {
    sections.push(
      "",
      "## Before/after wording evidence",
      "",
      "No sentence-level before/after comparison is published for this record. That is an absence of comparison evidence, not proof that nothing changed.",
    );
  }

  if (additions.length) {
    sections.push("", "## Later homepage-only wording", "");
    for (const addition of additions) {
      sections.push(
        `Observed on the ${addition.afterLabel} homepage fetch of ${addition.url}:`,
        "",
        quote(addition.text),
        "",
        addition.gap,
      );
    }
  }

  if (contentDiff?.waybackUrl || contentDiff?.significance) {
    sections.push(
      "",
      "## Compared page capture",
      "",
      ...bullet([
        contentDiff.significance ? `Content-comparison label: ${contentDiff.significance}.` : "",
        typeof contentDiff.coverage === "number" ? `Coverage score: ${contentDiff.coverage}.` : "",
        contentDiff.snapshotTs ? `Compared capture date: ${formatSnapshotTs(contentDiff.snapshotTs)}.` : "",
        contentDiff.waybackUrl ? `Compared Wayback capture: ${contentDiff.waybackUrl}` : "",
        "A partial or replayed capture can combine assets from different times; open the capture before relying on page-level context.",
      ]),
    );
  }

  if (person.pages?.length) {
    sections.push("", "## April 2025 scrape excerpts", "");
    for (const page of person.pages) {
      sections.push(
        `### ${page.key}`,
        "",
        `Stored extract length: ${Number(page.chars).toLocaleString("en-GB")} characters.`,
        "",
        quote(`${page.snippet}…`),
      );
    }
  } else {
    sections.push(
      "",
      "## April 2025 scrape excerpts",
      "",
      "No scrape excerpts are available for this candidate. A recorded URL or registry entry does not imply that content was preserved.",
    );
  }

  sections.push("", "## December 2026 operational recheck", "", ...refreshLines(refresh, checkedLabel, input.refreshCovered !== false));

  sections.push(
    "",
    "## Source digests",
    "",
    ...bullet([
      `Claim-diff object used in this pack: ${sourceDigest(claimDiff ?? null)}`,
      `Content-diff object used in this pack: ${sourceDigest(contentDiff ?? null)}`,
      "These digests identify the exact committed comparison objects copied into this pack; they do not authenticate the original campaign pages.",
    ]),
  );

  sections.push(
    "",
    "## Limits",
    "",
    ...bullet([
      "An unavailable page is not proof of deliberate deletion, permanence, intent or wrongdoing.",
      "A missing sentence is evidence for review, not proof it was removed.",
      "A redesign or navigation change can make wording absent from a homepage even when it remains elsewhere.",
      "The exact edit time is unknown between two observations.",
      "The audit records HTTP behaviour at observation time; it is not a live check.",
      "The operational recheck does not overwrite the September audit.",
    ]),
    "",
    "## Citation",
    "",
    candidateCitation(person),
  );

  return `${sections.join("\n")}\n`;
}
