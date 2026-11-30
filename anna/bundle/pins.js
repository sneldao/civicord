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

/** Deterministic sentence split — same discipline as the ledger's diffs. */
export function sentences(text) {
  return String(text ?? "")
    .split(/(?<=[.!?])\s+(?=["'“(\[]?[A-Z0-9])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 500);
}

/** kept/removed/added between two snapshot texts — counts plus bounded
 *  samples; anything about *why* is deliberately absent. */
export function diffSentences(prevText, nextText) {
  const prev = sentences(prevText);
  const next = sentences(nextText);
  const prevSet = new Set(prev);
  const nextSet = new Set(next);
  const kept = next.filter((s) => prevSet.has(s)).length;
  const removed = prev.filter((s) => !nextSet.has(s));
  const added = next.filter((s) => !prevSet.has(s));
  return {
    kept,
    removedCount: removed.length,
    addedCount: added.length,
    removed: removed.slice(0, 5),
    added: added.slice(0, 5),
  };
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
  await storageSet(anna, PINS_KEY, pins.slice(0, PIN_MAX));
}

export function newPinId(url, at) {
  return `pin_${at.toString(36)}_${hashText(url)}`;
}

/** Build the pin record from a fetch result — the first check is the
 *  baseline: everything is "kept", nothing removed or added. */
export function buildPin(url, title, pageText, at) {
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
  return { v: 1, id: newPinId(url, at), url, title: String(title ?? "").slice(0, 200), firstAt: at, checks: [check] };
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
  if (pin.checks.length > PIN_HISTORY) pin.checks = pin.checks.slice(pin.checks.length - PIN_HISTORY);
  return pin;
}

/** The one-line status a pin renders — counts only, never motive. */
export function pinStatusLine(pin) {
  const last = pin.checks[pin.checks.length - 1];
  const d = new Date(last.at).toISOString().slice(0, 10);
  if (last.status === "unchanged") {
    return `${pin.url} — no change found at the ${d} check (${last.sentenceCount ?? last.keptCount} sentences).`;
  }
  return `${pin.url} — at the ${d} check: ${last.keptCount} sentence${last.keptCount === 1 ? "" : "s"} still present, ${last.removedCount} no longer found, ${last.addedCount} new.`;
}

/** The limits that always travel with a pin and any citation of it. */
export const PIN_LIMITS = [
  "This records what an automated fetch could see on the dates shown. A missing sentence is not proof of removal; an unchanged page is not proof of honesty.",
  "Pins watch public pages. Do not use this to track private individuals.",
  "Checks happen when you press Check — the app does not monitor in the background.",
];
