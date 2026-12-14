// Civicord Anna — local export builders (Tier 0).
//
// Pure text builders for the artifacts a user takes away: a seat dossier,
// a pin dossier with its full diff, and CSV exits. No host calls, no model
// text — every line comes from the bundled snapshot or the user's own
// stored pin text, and the limits always travel (docs/anna-watchlist.md).

import { PIN_LIMITS, diffSentences, sentences } from "./pins.js";
import { csvEscape, outcomeLabel } from "./browse.js";

const d10 = (at) => (typeof at === "number" ? new Date(at).toISOString().slice(0, 10) : "");

function statsLines(seatDoc) {
  const st = seatDoc?.seat?.stats;
  if (!st) return [];
  const row = (k, v) => `- ${k}: ${v}`;
  return [
    row("Sites on the ledger", st.sites ?? 0),
    row("Answered (HTTP success)", st.live ?? 0),
    row("Gone", st.gone ?? 0),
    row("Redirected", st.redirected ?? 0),
    row("HTTP errors", st.http_error ?? 0),
  ];
}

/** Full seat dossier as plain text — the exportable end of the browse →
 *  dossier → take-it-away workflow. */
export function seatDossierText(seatDoc, index) {
  const seat = seatDoc?.seat ?? {};
  const lines = [
    `Civicord dossier — ${seat.name ?? "record"}${seat.region ? `, ${seat.region}` : ""}`,
    index?.auditLabel || index?.auditDate ? `Recorded ${index.auditLabel ?? index.auditDate}.` : "",
    "",
    seatDoc?.speech ?? "",
    "",
    "AUDIT STATS",
    ...statsLines(seatDoc),
    "",
    "CANDIDATES",
  ];
  for (const c of seatDoc?.perCandidate ?? []) {
    lines.push(`- ${c.name} (${c.party}) — ${outcomeLabel(c.outcome)}`);
    lines.push(`  ${c.story}`);
  }
  if (seatDoc?.leadLine) lines.push("", "WHAT HAPPENED TO THE WORDS", seatDoc.leadLine);
  lines.push("", "LIMITS — always");
  for (const l of seatDoc?.limits ?? []) lines.push(`- ${l}`);
  lines.push("", `Full record: ${seatDoc?.record ?? ""}`, `Source: ${seatDoc?.source ?? ""}`);
  lines.push("This is a public ledger of what an automated check could see. It is not a finding about anyone's conduct.");
  return lines.filter((l) => l !== "").join("\n") + "\n";
}

/** Recompute the full diff between the last two stored checks of a pin.
 *  Stored checks only keep bounded samples; the texts themselves are
 *  stored, so the viewer/exporter can rebuild the complete lists. */
export function pinDiff(pin) {
  const checks = pin?.checks ?? [];
  if (checks.length < 2) return null;
  const prev = checks[checks.length - 2];
  const last = checks[checks.length - 1];
  const d = diffSentences(prev.text ?? "", last.text ?? "");
  // Full sentence lists (multiset difference), not the bounded samples.
  const prevS = sentences(prev.text ?? "");
  const nextS = sentences(last.text ?? "");
  const count = (arr) => {
    const m = new Map();
    for (const s of arr) m.set(s, (m.get(s) ?? 0) + 1);
    return m;
  };
  const pc = count(prevS);
  const nc = count(nextS);
  const removedAll = [];
  const addedAll = [];
  for (const [s, n] of pc) for (let i = nc.get(s) ?? 0; i < n; i++) removedAll.push(s);
  for (const [s, n] of nc) for (let i = pc.get(s) ?? 0; i < n; i++) addedAll.push(s);
  return {
    fromAt: prev.at,
    toAt: last.at,
    kept: d.kept,
    removedCount: d.removedCount,
    addedCount: d.addedCount,
    removed: removedAll,
    added: addedAll,
  };
}

/** Pin dossier: identity, dated history, latest diff, latest snapshot
 *  text, and the limits — everything a citation needs, in one text. */
export function pinDossierText(pin) {
  const checks = pin?.checks ?? [];
  const last = checks[checks.length - 1];
  const lines = [
    `Civicord watchlist pin — ${pin?.title || pin?.url}`,
    `URL: ${pin?.url}`,
    pin?.via === "paste" ? "Stored from pasted text (no page was fetched)." : "",
    pin?.via === "bundle" ? "Stored from the app's committed record." : "",
    `First pinned: ${d10(pin?.firstAt)}`,
    "",
    "HISTORY",
  ];
  for (const c of checks) {
    const n = c.sentenceCount ?? c.keptCount ?? 0;
    lines.push(
      `- ${d10(c.at)} — ${c.status} — ${n} sentences${c.removedCount || c.addedCount ? `, ${c.keptCount} kept, ${c.removedCount} no longer found, ${c.addedCount} new` : ""} (hash ${c.hash})`,
    );
  }
  const diff = pinDiff(pin);
  if (diff) {
    lines.push("", `LATEST CHANGE (${d10(diff.fromAt)} → ${d10(diff.toAt)})`);
    lines.push(`Kept: ${diff.kept}. No longer found: ${diff.removedCount}. New: ${diff.addedCount}.`);
    if (diff.removed.length) {
      lines.push("", "No longer found:");
      for (const s of diff.removed) lines.push(`- ${s}`);
    }
    if (diff.added.length) {
      lines.push("", "New:");
      for (const s of diff.added) lines.push(`+ ${s}`);
    }
  } else {
    lines.push("", "No change check yet — check again to see what changed.");
  }
  lines.push("", "LATEST SNAPSHOT TEXT");
  lines.push(last?.text ?? "");
  lines.push("", "LIMITS — always");
  for (const l of PIN_LIMITS) lines.push(`- ${l}`);
  return lines.filter((l) => l !== "").join("\n") + "\n";
}

/** All pins as CSV — the watchlist data exit. */
export function pinsToCsv(pins) {
  const head = ["url", "title", "via", "first_pinned", "last_checked", "status", "sentences", "kept", "removed", "added", "hash"];
  const lines = [head.join(",")];
  for (const p of pins ?? []) {
    const last = p.checks?.[p.checks.length - 1] ?? {};
    lines.push(
      [
        p.url,
        p.title,
        p.via ?? "fetch",
        d10(p.firstAt),
        d10(last.at),
        last.status ?? "",
        last.sentenceCount ?? last.keptCount ?? 0,
        last.keptCount ?? 0,
        last.removedCount ?? 0,
        last.addedCount ?? 0,
        last.hash ?? "",
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return lines.join("\n") + "\n";
}
