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

import { unwrap } from "./session.js";
import {
  PIN_LIMITS,
  PIN_TEXT_CAP,
  appendCheck,
  buildPin,
  buildRecordSnapshot,
  extractMainText,
  listPins,
  recordSlugFromUrl,
  sameUrl,
  savePins,
  validatePinUrl,
} from "./pins.js";

const defaultExtract = extractMainText;
const FETCH_TIMEOUT_MS = 45_000;

/** Page-level error strings from the host → stable app codes. */
function codeFromPageError(raw) {
  const s = String(raw ?? "").trim().toUpperCase();
  if (!s) return "fetch";
  if (/^HTTP_\d{3}$/.test(s)) return s.toLowerCase();
  if (s.startsWith("UNSUPPORTED_CONTENT_TYPE")) return "unsupported";
  if (s === "SSRF_BLOCKED") return "blocked";
  if (s === "TIMEOUT") return "timeout";
  if (s === "PARSE_FAILED") return "no_text";
  if (s === "TOO_LARGE") return "too_large";
  if (s === "TOO_MANY_REDIRECTS") return "redirects";
  if (s.startsWith("TRANSPORT_ERROR")) return "transport";
  return "fetch";
}

/** Host-level RPC error → app code. The SDK rejects with
 *  `APP_ERR_NOT_GRANTED` / `APP_ERR_QUOTA_EXCEEDED` and friends. */
function codeFromHostError(e) {
  const code = String(e?.code ?? e?.data?.code ?? "");
  if (/NOT_GRANTED/i.test(code) || /not.?granted/i.test(e?.message ?? "")) return "grant";
  if (/QUOTA/i.test(code) || /quota/i.test(e?.message ?? "")) return "quota";
  if (/timeout|timed out/i.test(code) || /timed out/i.test(e?.message ?? "")) return "timeout";
  return "fetch";
}

/**
 * Normalize a `web.fetch` response across the shapes seen in the wild:
 * the production `{pages}`, the older/other `{results}`, and a nested
 * `{data:{pages}}`. Anything per-page that failed becomes a coded refusal
 * instead of "no readable text".
 */
export function normalizeFetch(res, url) {
  const pages = Array.isArray(res?.pages)
    ? res.pages
    : Array.isArray(res?.results)
      ? res.results
      : Array.isArray(res?.data?.pages)
        ? res.data.pages
        : null;
  if (!pages) return { ok: false, code: "shape" };
  const entry =
    pages.find((p) => sameUrl(p?.url, url) || sameUrl(p?.final_url, url)) ?? pages[0];
  if (!entry || typeof entry !== "object") return { ok: false, code: "shape" };
  if (entry.ok === false || entry.error) return { ok: false, code: codeFromPageError(entry.error) };

  const contentText =
    typeof entry.content === "string"
      ? entry.content
      : typeof entry.content?.text === "string"
        ? entry.content.text
        : null;
  const plain = [contentText, entry.text, entry.markdown, entry.body].find(
    (v) => typeof v === "string",
  );
  const html = typeof entry.html === "string" ? entry.html : null;
  const text = plain ?? html;
  if (typeof text !== "string" || !text.trim()) return { ok: false, code: "no_text" };
  return {
    ok: true,
    text,
    plain: plain !== undefined,
    title: typeof entry.title === "string" ? entry.title : null,
    finalUrl: entry.final_url ?? entry.url ?? url,
  };
}

/**
 * Fetch a public page through the host. One URL per call, `max_chars` set
 * to the pin cap so nothing is silently truncated below what we store, and
 * a per-call timeout so a slow site cannot hang the button for a minute.
 * Failures throw an Error whose `.code` is one of the app codes above.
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
    err.code = codeFromHostError(e);
    err.detail = e?.code ?? null;
    throw err;
  }
  const norm = normalizeFetch(res, url);
  if (!norm.ok) {
    const err = new Error("fetch failed");
    err.code = norm.code;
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
export async function pinUrl(anna, { url, title, extract, recordText }, at = Date.now()) {
  const v = validatePinUrl(url);
  if (!v.ok) return { ok: false, error: v.error };
  const pins = await listPins(anna);
  if (pins.some((p) => sameUrl(p.url, v.url))) return { ok: false, error: "duplicate" };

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
    if (!bundled) return { ok: false, error: e?.code ?? "fetch" };
    pageText = String(bundled);
    via = "bundle";
    fallback = e?.code ?? "fetch";
  }
  const pin = buildPin(v.url, title ?? pageTitle ?? v.url, pageText, at, via, fallback);
  await savePins(anna, [pin, ...pins]);
  return fallback ? { ok: true, pin, fallback } : { ok: true, pin };
}

/** Check a pin: one fetch → deterministic diff vs the last stored text. */
export async function checkPin(anna, pin, at = Date.now(), extract) {
  const page = await fetchPage(anna, pin.url);
  const pageText = page.plain ? page.text : (extract ?? defaultExtract)(page.text);
  if (!pageText.trim()) {
    const e = new Error("the fetch returned no readable text");
    e.code = "no_text";
    throw e;
  }
  appendCheck(pin, pageText, at);
  const pins = await listPins(anna);
  const idx = pins.findIndex((p) => p.id === pin.id);
  if (idx === -1) pins.unshift(pin);
  else pins[idx] = pin;
  await savePins(anna, pins);
  return pin;
}

export { PIN_LIMITS, buildRecordSnapshot };
