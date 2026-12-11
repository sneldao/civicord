// Host error codes → stable app codes. One mapping shared by the fetch
// adapter and the ask flow, so a quota refusal reads the same wherever it
// happens. Unknown host codes stay diagnosable: callers keep the raw string
// and the copy names it.

/** Per-page `error` strings from web.fetch → app codes. */
export function pageErrorCode(raw) {
  const s = String(raw ?? "").trim().toUpperCase();
  if (!s) return "fetch";
  const http = /^HTTP_(\d{3})$/.exec(s);
  if (http) return `http_${http[1]}`;
  if (s === "SSRF_BLOCKED") return "blocked";
  if (s === "TIMEOUT") return "timeout";
  if (s === "PARSE_FAILED") return "no_text";
  if (s === "TOO_LARGE") return "too_large";
  if (s === "TOO_MANY_REDIRECTS") return "redirects";
  if (s.startsWith("UNSUPPORTED_CONTENT_TYPE")) return "unsupported";
  if (s.startsWith("TRANSPORT_ERROR")) return "transport";
  return "fetch";
}

/** A rejected host RPC (the SDK throws with `.code`) → app code. */
export function hostErrorCode(e) {
  const code = String(e?.code ?? e?.data?.code ?? "");
  const msg = String(e?.message ?? "");
  const both = `${code} ${msg}`;
  if (/NOT_GRANTED|not.?granted/i.test(both)) return "grant";
  if (/QUOTA|quota/i.test(both)) return "quota";
  if (/TIMEOUT|timed out/i.test(both)) return "timeout";
  return "fetch";
}

/** Storage refusals (quota/full) deserve their own sentence, not "fetch". */
export function isStorageError(e) {
  return /storage|quota|space|full/i.test(`${e?.code ?? ""} ${e?.message ?? ""}`);
}

/** Every code the fetch path can hand to the UI. Kept explicit so the copy
 *  test can prove there is no silent generic fallback. */
export const FETCH_ERROR_CODES = [
  "url",
  "private",
  "duplicate",
  "full",
  "grant",
  "quota",
  "no_text",
  "unsupported",
  "blocked",
  "timeout",
  "too_large",
  "redirects",
  "transport",
  "shape",
  "host",
  "fetch",
  "storage",
];
