// Civicord Anna — the personal civic watchlist core. Pin any PUBLIC page,
// keep what it said, see what changed, cite it with its limits.
//
// Invariants (docs/anna-watchlist.md):
// - no model text in the record: snapshots come from the host's web.fetch
//   and every derived number here is deterministic
// - the schema has no motive field: a diff reports sentences, never intent
// - bounds: PIN_TEXT_CAP chars of stored text per check, PIN_HISTORY
//   checks per pin, PIN_MAX pins — quota honesty by construction

import { storageGet, storageSet } from "./session.js";

export const PINS_KEY = "civicord/pins";
export const PIN_TEXT_CAP = 32_000;
export const PIN_HISTORY = 5;
export const PIN_MAX = 100;

// ── deterministic text processing ──────────────────────────────────────

/** FNV-1a 32-bit hash, hex — change detection without a crypto dependency. */
export function hashText(text) {
  let h = 0x811c9dc5;
  const s = String(text ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

/** Deterministic HTML → readable text: strip script/style/head noise, tags,
 *  decode the common entities, collapse whitespace. No heuristics. */
export function extractMainText(html) {
  let s = String(html ?? "");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, " ");
  s = s.replace(/<style[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<head[\s\S]*?<\/head>/gi, " ");
  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<[^>]+>/g, " ");
  s = s.replace(/&([a-z#0-9]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? " ");
  return s.replace(/\s+/g, " ").trim();
}

// Abbreviations that end with a full stop but do not end a sentence.
// Titles and Latin abbreviations are always followed by more sentence;
// a dotted acronym is only ambiguous (U.S. It …), so it merges only when
// the following word is lower-case. Over-splitting a title inflates the
// "removed" count, which is the worst error this product can make.
const TITLE = /^(?:Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr|Rev|Hon|No|vs|approx|Fig|Ref|Inc|Ltd|Co|Corp|Dept|Univ)\.$/i;
const LATIN = /^(?:e\.g|i\.e)$/i;
const SINGLE_INITIAL = /^[A-Z]\.$/;
const SPACED_INITIALS = /^[A-Z]\.(?:\s+[A-Z]\.)+$/;
const DOTTED_ACRONYM = /^(?:[A-Z]\.){2,}$/;

function endsAbbrev(part, next = "") {
  if (TITLE.test(part) || LATIN.test(part)) return true;
  if (SINGLE_INITIAL.test(part) || SPACED_INITIALS.test(part)) return true;
  if (DOTTED_ACRONYM.test(part)) return /^[a-z]/.test(next);
  return false;
}

/** Deterministic sentence split — same discipline as the ledger's diffs. */
export function sentences(text) {
  const parts = String(text ?? "")
    .split(/(?<=[.!?])\s+(?=["'“(\[]?[A-Z0-9])/u)
    .map((s) => s.trim())
    .filter(Boolean);
  const merged = [];
  for (const p of parts) {
    if (merged.length && endsAbbrev(merged[merged.length - 1], p)) {
      merged[merged.length - 1] += ` ${p}`;
    } else {
      merged.push(p);
    }
  }
  return merged.filter((s) => s.length > 0 && s.length <= 500);
}

function countBy(items) {
  const m = new Map();
  for (const s of items) m.set(s, (m.get(s) ?? 0) + 1);
  return m;
}

/** kept/removed/added between two snapshot texts — counts plus bounded
 *  samples; anything about *why* is deliberately absent.
 *
 *  Multiset semantics: a sentence repeated twice that now appears once is
 *  one removal, and a page that only reorders sentences reports no change.
 *  Set semantics would silently under-count both. */
export function diffSentences(prevText, nextText) {
  const prev = sentences(prevText);
  const next = sentences(nextText);
  const prevCount = countBy(prev);
  const nextCount = countBy(next);
  let kept = 0;
  let removedCount = 0;
  let addedCount = 0;
  const removed = [];
  const added = [];
  for (const [s, n] of prevCount) {
    const m = nextCount.get(s) ?? 0;
    kept += Math.min(n, m);
    if (n > m) {
      removedCount += n - m;
      removed.push(s);
    }
  }
  for (const [s, n] of nextCount) {
    const m = prevCount.get(s) ?? 0;
    if (n > m) {
      addedCount += n - m;
      added.push(s);
    }
  }
  return {
    kept,
    removedCount,
    addedCount,
    removed: removed.slice(0, 5),
    added: added.slice(0, 5),
  };
}

// ── URL identity ────────────────────────────────────────────────────────

/** Comparable form of a URL: lower-case host, no trailing slash, query kept.
 *  The site 308-redirects `/constituencies/exeter` to `/constituencies/exeter/`,
 *  so pins and fetched pages must compare equal across that hop. */
export function normalizeUrlKey(raw) {
  try {
    const u = new URL(String(raw ?? "").trim());
    const path = u.pathname.replace(/\/+$/, "") || "/";
    return `${u.protocol}//${u.host.toLowerCase()}${path}${u.search}`;
  } catch {
    return String(raw ?? "").trim();
  }
}

export function sameUrl(a, b) {
  return normalizeUrlKey(a) === normalizeUrlKey(b);
}

const RECORD_HOSTS = new Set(["civicord.pages.dev", "www.civicord.pages.dev"]);

/** True when `host` is a host the app serves its own records from. Exported
 *  so the snapshot test can prove every bundled record URL is recognised —
 *  a future domain migration fails the build instead of the pin. */
export function isRecordHost(host) {
  return RECORD_HOSTS.has(String(host ?? "").toLowerCase());
}

/** The seat slug when `raw` is one of Civicord's own public record URLs
 *  (`https://civicord.pages.dev/constituencies/<slug>[/]`), else null.
 *  Those records are bundled, so they can be pinned without a live fetch. */
export function recordSlugFromUrl(raw) {
  let u;
  try {
    u = new URL(String(raw ?? "").trim());
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (!RECORD_HOSTS.has(u.hostname.toLowerCase())) return null;
  const m = /^\/constituencies\/([a-z0-9-]+)\/?$/i.exec(u.pathname);
  return m ? m[1].toLowerCase() : null;
}

/** Deterministic plain-text snapshot of a bundled seat record. Used only for
 *  Civicord's own URLs when the live fetch is unavailable — every line comes
 *  from the committed snapshot, never from a model. */
export function buildRecordSnapshot(seatDoc, index) {
  const seat = seatDoc?.seat ?? {};
  const lines = [`Civicord public record — ${seat.name ?? "record"}${seat.region ? `, ${seat.region}` : ""}`];
  const recorded = index?.auditLabel ?? index?.auditDate;
  if (recorded) lines.push(`Recorded ${recorded}.`);
  if (seatDoc?.speech) lines.push("", seatDoc.speech);
  const per = seatDoc?.perCandidate ?? [];
  if (per.length) {
    lines.push("", "Candidate outcomes:");
    for (const c of per) lines.push(`- ${c.name} (${c.party}) — ${c.story}`);
  }
  if (seatDoc?.leadLine) lines.push("", "What happened to the words:", seatDoc.leadLine);
  if (seatDoc?.record) lines.push("", `Full record: ${seatDoc.record}`);
  if (seatDoc?.source) lines.push(`Source: ${seatDoc.source}`);
  const limits = seatDoc?.limits ?? [];
  if (limits.length) {
    lines.push("", "Limits — always:");
    for (const l of limits) lines.push(`- ${l}`);
  }
  return lines.join("\n").trim();
}

// ── URL validation (public pages only) ──────────────────────────────────

/** http(s) public URL, no credentials — the same rules the site's
 *  correction queue applies. Anything else is refused. */
export function validatePinUrl(raw) {
  let u;
  try {
    u = new URL(String(raw ?? "").trim());
  } catch {
    return { ok: false, error: "url" };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, error: "url" };
  if (u.username || u.password) return { ok: false, error: "url" };
  // private/local first — they must not fall through to the generic refusal
  if (u.hostname === "localhost" || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)) {
    return { ok: false, error: "private" };
  }
  if (!u.hostname.includes(".")) return { ok: false, error: "url" };
  return { ok: true, url: u.toString() };
}

// ── storage ─────────────────────────────────────────────────────────────

const isPin = (p) =>
  p && typeof p === "object" && !Array.isArray(p) && typeof p.url === "string" &&
  Array.isArray(p.checks) && p.checks.length >= 1;

export function validatePinRecord(raw) {
  if (!isPin(raw) || raw.v !== 1) return null;
  if (typeof raw.id !== "string" || raw.id.length > 80) return null;
  return raw;
}

export async function listPins(anna) {
  const raw = await storageGet(anna, PINS_KEY);
  if (raw == null) return [];
  if (!Array.isArray(raw)) return [];
  return raw.filter(validatePinRecord);
}

export async function savePins(anna, pins) {
  // No silent truncation: the PIN_MAX bound is enforced at pin time with
  // an explicit `full` refusal (see watchlist.js). Truncating here would
  // silently delete the oldest record — the data-loss bug class this
  // module exists to avoid. Callers that bypass pinUrl must handle the
  // bound themselves; a violation fails loudly in tests via contract.mjs.
  if (pins.length > PIN_MAX) {
    throw new Error(`pin bound exceeded (${pins.length} > ${PIN_MAX}) — refuse with 'full' instead of truncating`);
  }
  await storageSet(anna, PINS_KEY, pins);
}

/** Remove one pin by id. Returns how many were removed (0 or 1) so the UI
 *  can say whether anything changed. */
export async function removePin(anna, id) {
  const pins = await listPins(anna);
  const next = pins.filter((p) => p.id !== id);
  if (next.length !== pins.length) await savePins(anna, next);
  return { removed: pins.length - next.length };
}

/** Remove every pin (the explicit "start over" path). Returns the count. */
export async function clearPins(anna) {
  const pins = await listPins(anna);
  await savePins(anna, []);
  return { removed: pins.length };
}

export function newPinId(url, at) {
  return `pin_${at.toString(36)}_${hashText(url)}`;
}

/** Build the pin record from a fetch result — the first check is the
 *  baseline: everything is "kept", nothing removed or added. `via` records
 *  where the baseline came from: "fetch" (live) or "bundle" (the app's own
 *  committed record, used when the live page cannot be read). */
export function buildPin(url, title, pageText, at, via = "fetch", fallback = null) {
  const text = String(pageText ?? "").slice(0, PIN_TEXT_CAP);
  const sents = sentences(text);
  const check = {
    at,
    hash: hashText(text),
    status: "ok",
    chars: text.length,
    sentenceCount: sents.length,
    keptCount: sents.length,
    removedCount: 0,
    addedCount: 0,
    removed: [],
    added: [],
    text,
  };
  const pin = { v: 1, id: newPinId(url, at), url, title: String(title ?? "").slice(0, 200), firstAt: at, checks: [check] };
  if (via !== "fetch") pin.via = via;
  if (fallback) {
    pin.fallback =
      typeof fallback === "string"
        ? { code: fallback, at }
        : { code: String(fallback.code ?? "fetch"), raw: fallback.raw ?? null, at };
  }
  return pin;
}

/** Build a pin from text the user pasted — no fetch, no host web call.
 *  `url` is optional provenance (validated by the caller when present);
 *  without one the pin is keyed by label + content hash. via:"paste"
 *  marks the whole pin so checks stay paste-based unless the user fetches. */
export function buildPastePin({ label = "", url = "", text = "" } = {}, at, via = "paste") {
  const cleanText = String(text ?? "");
  if (!cleanText.trim()) return null;
  const title = String(label || url || "Pasted text").slice(0, 200);
  const key = url || `pasted-text://${hashText(cleanText)}`;
  const pin = buildPin(key, title, cleanText, at, via);
  return pin;
}

/** Append a check (diff vs the last stored text), bounded to PIN_HISTORY. */
export function appendCheck(pin, pageText, at) {
  const prev = pin.checks[pin.checks.length - 1];
  const text = String(pageText ?? "").slice(0, PIN_TEXT_CAP);
  const diff = diffSentences(prev.text, text);
  const unchanged = diff.removedCount === 0 && diff.addedCount === 0;
  const check = {
    at,
    hash: hashText(text),
    status: unchanged ? "unchanged" : "changed",
    chars: text.length,
    keptCount: diff.kept,
    removedCount: diff.removedCount,
    addedCount: diff.addedCount,
    removed: diff.removed,
    added: diff.added,
    text,
  };
  pin.checks.push(check);
  trimHistory(pin, check);
  return pin;
}

/** Re-baseline a pin against a live fetch. Used once when a pin built from
 *  the bundled record (a different text shape) first reaches the live page:
 *  diffing the two would invent changes that never happened. */
export function appendBaseline(pin, pageText, at) {
  const text = String(pageText ?? "").slice(0, PIN_TEXT_CAP);
  const sents = sentences(text);
  const check = {
    at,
    hash: hashText(text),
    status: "baseline",
    chars: text.length,
    sentenceCount: sents.length,
    keptCount: sents.length,
    removedCount: 0,
    addedCount: 0,
    removed: [],
    added: [],
    text,
    rebaselined: true,
  };
  pin.checks.push(check);
  trimHistory(pin, check);
  return pin;
}

function trimHistory(pin, check) {
  if (pin.checks.length > PIN_HISTORY) {
    pin.checks = pin.checks.slice(pin.checks.length - PIN_HISTORY);
    check.dropped = true;
  }
}

/** The one-line status a pin renders — counts only, never motive. */
export function pinStatusLine(pin) {
  const last = pin.checks[pin.checks.length - 1];
  const d = new Date(last.at).toISOString().slice(0, 10);
  const n = last.sentenceCount ?? last.keptCount;
  const drop = last.dropped ? ` The oldest check was dropped — ${PIN_HISTORY} are kept.` : "";
  if (pin.via === "paste") {
    const counts =
      pin.checks.length === 1 || last.status === "baseline"
        ? `baseline dated ${d}, ${n} sentences stored from pasted text — no page was fetched to store it.`
        : `${pin.checks.length} stored versions; latest ${d}: ${last.keptCount} kept, ${last.removedCount} no longer found, ${last.addedCount} new — all from pasted text.`;
    return `${pin.url} — ${counts}`;
  }
  if (pin.via === "bundle") {
    const why = pin.fallback ? ` — the live fetch was refused (${pin.fallback.raw ?? pin.fallback.code})` : "";
    return `${pin.url} — snapshot of the app's committed record${why}; baseline dated ${d}, ${n} sentences.`;
  }
  if (last.status === "baseline") {
    return `${pin.url} — live baseline dated ${d}: ${n} sentences recorded. Future checks compare against it.${drop}`;
  }
  if (pin.checks.length === 1) {
    return `${pin.url} — baseline dated ${d}: ${n} sentences recorded. Check again to see what changed.${drop}`;
  }
  if (last.status === "unchanged") {
    return `${pin.url} — no change found at the ${d} check (${n} sentences).${drop}`;
  }
  return `${pin.url} — at the ${d} check: ${last.keptCount} sentence${last.keptCount === 1 ? "" : "s"} still present, ${last.removedCount} no longer found, ${last.addedCount} new.${drop}`;
}

/** The limits that always travel with a pin and any citation of it. */
export const PIN_LIMITS = [
  "This records what an automated fetch could see on the dates shown. A missing sentence is not proof of removal; an unchanged page is not proof of honesty.",
  "Pins watch public pages. Do not use this to track private individuals.",
  "Checks happen when you press Check — the app does not monitor in the background.",
];
