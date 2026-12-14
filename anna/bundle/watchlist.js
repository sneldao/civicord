// Civicord Anna — watchlist flows: fetch through the host (web.fetch),
// pin, check. One fetch per action, always — the run feed shows it.
//
// The wire contract is the SDK's (app-runtime v0.29.0, docs/design/
// app-web-search.md §2):
//
//   anna.web.fetch({urls, format?, max_chars?, timeout_ms?})
//     → {pages: [{url, ok, final_url, title, content, truncated, error}],
//        quota_consumed}
//
// `content` is already extracted plain text. v0.3.2 read `results` (the
// search shape) and every successful fetch looked empty — fixed in v0.3.3,
// and the test fake now mirrors this shape, not the app's guess.
//
// Writes are serialized in this window so a double-click cannot interleave
// read-modify-write on the pin array. Two windows still race (the host
// offers no compare-and-swap here); the UI says what is stored after every
// write, so the loser is visible rather than silent.

import { unwrap } from "./session.js";
import { hostErrorCode, pageErrorCode } from "./errors.js";
import {
  PIN_LIMITS,
  PIN_MAX,
  PIN_TEXT_CAP,
  appendBaseline,
  appendCheck,
  buildPastePin,
  buildPin,
  buildRecordSnapshot,
  clearPins,
  extractMainText,
  listPins,
  recordSlugFromUrl,
  removePin,
  sameUrl,
  savePins,
  validatePinUrl,
} from "./pins.js";

const defaultExtract = extractMainText;
const FETCH_TIMEOUT_MS = 45_000;

// ── serialized pin writes ───────────────────────────────────────────────

let writeQueue = Promise.resolve();

function enqueue(fn) {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => {});
  return run;
}

/**
 * Normalize a `web.fetch` response across the shapes seen in the wild:
 * the production `{pages}`, the older/other `{results}`, and a nested
 * `{data:{pages}}`. Anything per-page that failed becomes a coded refusal
 * instead of "no readable text".
 *
 * A wholly unrecognised response returns `keys` (top-level names only) so
 * the UI can name what arrived without logging page content.
 */
export function normalizeFetch(res, url) {
  const keys = Object.keys(res ?? {})
    .filter((k) => typeof k === "string")
    .slice(0, 12);
  const pages = Array.isArray(res?.pages)
    ? res.pages
    : Array.isArray(res?.results)
      ? res.results
      : Array.isArray(res?.data?.pages)
        ? res.data.pages
        : null;
  if (!pages) return { ok: false, code: "shape", keys };
  const entry =
    pages.find((p) => sameUrl(p?.url, url) || sameUrl(p?.final_url, url)) ?? pages[0];
  if (!entry || typeof entry !== "object") return { ok: false, code: "shape", keys };
  if (entry.ok === false || entry.error) {
    return {
      ok: false,
      code: pageErrorCode(entry.error),
      raw: entry.error == null ? null : String(entry.error),
    };
  }

  const plainText = [entry.content, entry.text, entry.markdown, entry.body].find(
    (v) => typeof v === "string" && v.trim(),
  );
  const html = typeof entry.html === "string" && entry.html.trim() ? entry.html : null;
  const text = plainText ?? html;
  if (typeof text !== "string" || !text.trim()) return { ok: false, code: "no_text" };
  return {
    ok: true,
    text,
    plain: typeof plainText === "string",
    title: typeof entry.title === "string" ? entry.title : null,
    finalUrl: entry.final_url ?? entry.url ?? url,
  };
}

/**
 * Fetch a public page through the host. One URL per call, `max_chars` set
 * to the pin cap so nothing is silently truncated below what we store, and
 * a per-call timeout so a slow site cannot hang the button for a minute.
 * Failures throw an Error whose `.code` is an app code and whose `.raw` is
 * the host's own code when it gave one.
 */
export async function fetchPage(anna, url) {
  if (!anna?.web?.fetch) {
    const e = new Error("the host does not offer web.fetch");
    e.code = "host";
    throw e;
  }
  let res;
  try {
    res = unwrap(
      await anna.web.fetch({ urls: [url], max_chars: PIN_TEXT_CAP }, { timeoutMs: FETCH_TIMEOUT_MS }),
    );
  } catch (e) {
    const err = new Error("fetch failed");
    err.code = hostErrorCode(e);
    err.raw = e?.code ?? null;
    throw err;
  }
  const norm = normalizeFetch(res, url);
  if (!norm.ok) {
    const err = new Error("fetch failed");
    err.code = norm.code;
    err.raw = norm.raw ?? null;
    err.keys = norm.keys ?? null;
    throw err;
  }
  return norm;
}

/** Pin a URL: validate → fetch → extract → baseline check → save.
 *
 *  For Civicord's own record URLs the bundled snapshot is the fallback when
 *  the live page cannot be read (bot rules, quota, offline): the pin is
 *  stored from the committed record and says so — never a fake live fetch.
 *  `recordText(slug) → Promise<string|null>` supplies that snapshot. */
export function pinUrl(anna, args, at = Date.now()) {
  return enqueue(() => pinUrlInner(anna, args, at));
}

async function pinUrlInner(anna, { url, title, extract, recordText }, at) {
  const v = validatePinUrl(url);
  if (!v.ok) return { ok: false, error: v.error };
  const pins = await listPins(anna);
  if (pins.some((p) => sameUrl(p.url, v.url))) return { ok: false, error: "duplicate" };
  if (pins.length >= PIN_MAX) return { ok: false, error: "full" };

  let pageText = null;
  let pageTitle = null;
  let via = "fetch";
  let fallback = null;
  const slug = recordSlugFromUrl(v.url);
  const bundledRecord = async () => {
    if (!slug || typeof recordText !== "function") return null;
    try { return await recordText(slug); } catch { return null; }
  };
  try {
    const page = await fetchPage(anna, v.url);
    pageText = page.plain ? page.text : (extract ?? defaultExtract)(page.text);
    pageTitle = page.title;
    if (!pageText || !pageText.trim()) {
      const e = new Error("the fetch returned no readable text");
      e.code = "no_text";
      throw e;
    }
  } catch (e) {
    const bundled = await bundledRecord();
    if (!bundled) {
      return { ok: false, error: e?.code ?? "fetch", raw: e?.raw ?? null, keys: e?.keys ?? null };
    }
    pageText = String(bundled);
    via = "bundle";
    fallback = { code: e?.code ?? "fetch", raw: e?.raw ?? null };
  }
  const pin = buildPin(v.url, title ?? pageTitle ?? v.url, pageText, at, via, fallback);
  await savePins(anna, [pin, ...pins]);
  return fallback ? { ok: true, pin, fallback } : { ok: true, pin };
}

/** Check a pin: one fetch → deterministic diff vs the last stored text.
 *  A pin built from the bundled record is re-baselined on its first live
 *  success instead of diffing two different text shapes. */
export function checkPin(anna, pin, at = Date.now(), extract) {
  return enqueue(() => checkPinInner(anna, pin, at, extract));
}

async function checkPinInner(anna, pin, at, extract) {
  const page = await fetchPage(anna, pin.url);
  const pageText = page.plain ? page.text : (extract ?? defaultExtract)(page.text);
  if (!pageText.trim()) {
    const e = new Error("the fetch returned no readable text");
    e.code = "no_text";
    throw e;
  }
  if (pin.via === "bundle") {
    appendBaseline(pin, pageText, at);
    delete pin.via;
    delete pin.fallback;
  } else {
    appendCheck(pin, pageText, at);
  }
  const pins = await listPins(anna);
  const idx = pins.findIndex((p) => p.id === pin.id);
  if (idx === -1) pins.unshift(pin);
  else pins[idx] = pin;
  await savePins(anna, pins);
  return pin;
}

/** Persist one pin back into the stored list (insert or replace). */
async function persistPin(anna, pin) {
  const pins = await listPins(anna);
  const idx = pins.findIndex((p) => p.id === pin.id);
  if (idx === -1) pins.unshift(pin);
  else pins[idx] = pin;
  await savePins(anna, pins);
  return pin;
}

/**
 * Pin text that is already on the device — pasted by the user, or the
 * app's own bundled record — with NO web.fetch call. This is the Tier-0
 * core of the watchlist: it works with the host's web access ungranted,
 * the account quota exhausted, or offline. Bounds and duplicate rules
 * are the same as the fetch path.
 */
export function pinLocalText(anna, { label = "", url = "", text = "" } = {}, at = Date.now(), via = "paste") {
  return enqueue(async () => {
    const cleanText = String(text ?? "");
    if (!cleanText.trim()) return { ok: false, error: "no_text" };
    let key = String(url ?? "").trim();
    if (key) {
      const v = validatePinUrl(key);
      if (!v.ok) return { ok: false, error: v.error };
      key = v.url;
    }
    const pins = await listPins(anna);
    if (key && pins.some((p) => sameUrl(p.url, key))) return { ok: false, error: "duplicate" };
    if (pins.length >= PIN_MAX) return { ok: false, error: "full" };
    const pin = buildPastePin({ label, url: key, text: cleanText }, at, via);
    if (!pin) return { ok: false, error: "no_text" };
    await savePins(anna, [pin, ...pins]);
    return { ok: true, pin };
  });
}

/**
 * Check a pin against newly pasted text — the no-fetch counterpart of
 * checkPin. Deterministic sentence diff vs the last stored text.
 */
export function checkPastedPin(anna, pin, text, at = Date.now()) {
  return enqueue(async () => {
    if (!String(text ?? "").trim()) {
      const e = new Error("no text pasted");
      e.code = "no_text";
      throw e;
    }
    appendCheck(pin, String(text), at);
    pin.checks[pin.checks.length - 1].source = "paste";
    return persistPin(anna, pin);
  });
}

/** Remove one pin (serialized with pin/check writes). */
export function forgetPin(anna, id) {
  return enqueue(() => removePin(anna, id));
}

/** Remove every pin (serialized with pin/check writes). */
export function clearWatchlist(anna) {
  return enqueue(() => clearPins(anna));
}

export { PIN_LIMITS, buildRecordSnapshot };
