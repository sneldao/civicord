// Civicord Anna — watchlist flows: fetch through the host (web.fetch),
// pin, check. One fetch per action, always — the run feed shows it.
//
// The fetch adapter normalizes the host's response shapes; the exact
// web.fetch contract is verified in the local harness before any version
// is cut (docs/anna-watchlist.md, open verification item 1).

import { unwrap } from "./session.js";
import {
  PIN_LIMITS,
  appendCheck,
  buildPin,
  extractMainText,
  listPins,
  savePins,
  validatePinUrl,
} from "./pins.js";

const defaultExtract = extractMainText;

/**
 * Fetch a public page through the host. The wire contract (SDK source,
 * web namespace v0.13.0) is `web.fetch({ urls: [...], format?, max_chars? })`;
 * the first call before the user grants per-app web access fails with
 * APP_NOT_GRANTED and the host shows a consent card. The response is
 * normalized across the plausible result shapes; anything that yields
 * no text is refused.
 */
export async function fetchPage(anna, url) {
  if (!anna?.web?.fetch) throw new Error("the host does not offer web.fetch");
  let res;
  try {
    res = unwrap(await anna.web.fetch({ urls: [url] }));
  } catch (e) {
    const code = e?.code ?? e?.data?.code ?? "";
    if (String(code).includes("NOT_GRANTED") || /not.?granted/i.test(e?.message ?? ""))
      throw new Error("grant");
    if (String(code).includes("QUOTA") || /quota/i.test(e?.message ?? ""))
      throw new Error("quota");
    throw new Error(e?.code ? `fetch failed (${e.code})` : "fetch failed");
  }
  const entry = Array.isArray(res?.results)
    ? (res.results.find((r) => r?.url === url) ?? res.results.find((r) => r?.text || r?.content) ?? res.results[0])
    : null;
  const text =
    entry?.content?.text ?? entry?.text ?? entry?.content ?? entry?.body ?? entry?.html ??
    res?.content?.text ?? res?.content ?? res?.text ?? res?.body ?? res?.html ?? null;
  if (typeof text !== "string" || !text.trim()) throw new Error("the fetch returned no readable text");
  return text;
}

/** Pin a URL: validate → fetch → extract → baseline check → save. */
export async function pinUrl(anna, { url, title, extract }, at = Date.now()) {
  const v = validatePinUrl(url);
  if (!v.ok) return { ok: false, error: v.error };
  const pins = await listPins(anna);
  if (pins.some((p) => p.url === v.url)) return { ok: false, error: "duplicate" };
  let pageText;
  try {
    const raw = await fetchPage(anna, v.url);
    pageText = (extract ?? defaultExtract)(raw);
  } catch (e) {
    if (e?.message === "grant") return { ok: false, error: "grant" };
    if (e?.message === "quota") return { ok: false, error: "quota" };
    return { ok: false, error: "fetch" };
  }
  if (!pageText.trim()) return { ok: false, error: "no-text" };
  const pin = buildPin(v.url, title ?? v.url, pageText, at);
  await savePins(anna, [pin, ...pins]);
  return { ok: true, pin };
}

/** Check a pin: one fetch → deterministic diff vs the last stored text. */
export async function checkPin(anna, pin, at = Date.now(), extract) {
  const raw = await fetchPage(anna, pin.url);
  const pageText = (extract ?? defaultExtract)(raw);
  if (!pageText.trim()) throw new Error("the fetch returned no readable text");
  appendCheck(pin, pageText, at);
  const pins = await listPins(anna);
  const idx = pins.findIndex((p) => p.id === pin.id);
  if (idx === -1) pins.unshift(pin);
  else pins[idx] = pin;
  await savePins(anna, pins);
  return pin;
}

export { PIN_LIMITS };
