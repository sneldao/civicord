// The host wire contract this app depends on, in one place — used by the
// fetch adapter's tests, the fake host, and the SDK contract sentinel.
//
// Source: @anna-ai/app-runtime v0.29.0 (`web` namespace docs) and
// anna-app-runtime-local `web_local.py`, which mirrors the production wire
// shape. If the host changes these keys, `test/contract.mjs` fails instead
// of the reviewer discovering it.

export const WIRE_SHAPE = {
  fetch: {
    request: ["urls", "format", "max_chars", "timeout_ms"],
    response: ["pages", "quota_consumed"],
    page: ["url", "ok", "final_url", "title", "content", "truncated", "error"],
    pageErrors: [
      "TIMEOUT",
      "SSRF_BLOCKED",
      "PARSE_FAILED",
      "TOO_LARGE",
      "TOO_MANY_REDIRECTS",
      "UNSUPPORTED_CONTENT_TYPE",
      "TRANSPORT_ERROR",
      "HTTP_4XX",
      "HTTP_5XX",
    ],
  },
};
