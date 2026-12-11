// Every refusal sentence the UI can show, in one module — so copy is
// reviewable, testable, and cannot drift from the error taxonomy.
//
// Rule: a refusal always says (1) what happened, (2) whether anything was
// stored, and (3) how to recover. The recovery controls are rendered by the
// caller; the sentence never dead-ends.

export const PIN_FAIL_COPY = {
  url: "That does not look like a public http(s) page.",
  private: "Private and local addresses cannot be pinned — public pages only.",
  duplicate: "That page is already on the watchlist.",
  full: "The watchlist is full (100 pins). Remove one to pin another.",
  grant:
    "Web access needs your approval first — approve the consent card beside the app, then pin again.",
  quota:
    "This account's Anna service quota is exhausted — an account limit, not a problem with the page. The app's own records still pin from the committed snapshot.",
  no_text:
    "The page loaded but returned no readable text. Pages that build their content with JavaScript often look empty to an automated fetch.",
  unsupported:
    "The watchlist stores HTML and plain-text pages only — this looks like a PDF, image or other file.",
  blocked: "The address resolves to a private or local network, so it cannot be fetched.",
  timeout: "The site did not answer in time.",
  too_large: "The page is too large to snapshot.",
  redirects: "The page redirected too many times.",
  transport: "The page could not be reached (network or DNS).",
  shape:
    "The host returned an unexpected fetch response, so the page text could not be read. This is a host contract problem, not the page.",
  host: "This host does not offer web fetching, so pages cannot be pinned here.",
  fetch: "The page could not be fetched — the site may be down or blocking.",
  storage: "This account's storage refused the write — an account limit, not the page.",
};

/** Copy for a fetch refusal. `extra.raw` is the host's own code and
 *  `extra.keys` are the top-level response keys for a shape mismatch —
 *  both are included so an unknown future failure is diagnosable from a
 *  screenshot. */
export function pinFailCopy(code, extra = {}) {
  const c = String(code ?? "");
  if (c === "shape" && Array.isArray(extra.keys) && extra.keys.length) {
    return `The host returned an unexpected fetch response (keys: ${extra.keys.join(", ")}), so the page text could not be read. This is a host contract problem, not the page.`;
  }
  if (c === "fetch" && extra.raw) {
    return `The page could not be fetched — the host reported ${extra.raw}.`;
  }
  const http = /^http_(\d{3})$/.exec(c);
  if (http) return `The site refused the fetch (HTTP ${http[1]}).`;
  if (PIN_FAIL_COPY[c]) return PIN_FAIL_COPY[c];
  if (extra.raw) return `The page could not be fetched — the host reported ${extra.raw}.`;
  return PIN_FAIL_COPY.fetch;
}

/** Copy for a model refusal on the ask path. The matching records are
 *  always offered below this sentence — the answer never depends on the
 *  model being available. */
export const MODEL_FAIL_COPY = {
  grant:
    "The model needs your approval first — approve the consent card beside the app, then ask again. The matching records are below.",
  quota:
    "This account's model quota is exhausted — an account limit, not the question. The matching records are below.",
  timeout: "The model did not answer in time. The matching records are below.",
  model: "The model is unavailable right now. The matching records are below.",
};

export function modelFailCopy(code) {
  return MODEL_FAIL_COPY[code] ?? MODEL_FAIL_COPY.model;
}
