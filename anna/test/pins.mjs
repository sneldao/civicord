// The personal civic watchlist: deterministic pins, byte-true snapshots via
// the host's web.fetch, sentence diffs with no motive fields, bounds
// enforced, limits always.
//
// v0.3.3 regression: the fake host now mirrors the PRODUCTION wire shape
// ({pages:[{url, ok, final_url, title, content, truncated, error}]}) — the
// v0.3.2 fake mirrored the app's wrong `results` guess, so 45 green tests
// missed a total failure on the real host.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PIN_HISTORY,
  PIN_LIMITS,
  PIN_TEXT_CAP,
  appendCheck,
  buildPin,
  buildRecordSnapshot,
  diffSentences,
  extractMainText,
  hashText,
  listPins,
  normalizeUrlKey,
  pinStatusLine,
  recordSlugFromUrl,
  sameUrl,
  sentences,
  validatePinUrl,
} from "../bundle/pins.js";
import { checkPin, fetchPage, normalizeFetch, pinUrl } from "../bundle/watchlist.js";
import { fakeAnna } from "./fake-anna.js";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = join(here, "..", "bundle", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));
const exeter = JSON.parse(readFileSync(join(DATA, "seats", "exeter.json"), "utf8"));
const EXETER_URL = "https://civicord.pages.dev/constituencies/exeter/";

const PAGE_A = "We will publish the full report by March. Funding is confirmed.";

test("extractMainText strips scripts, tags and entities deterministically", () => {
  const html = `<html><head><meta name="x" content="y"></head><body>
    <script>alert(1)</script><style>a{b}</style>
    <h1>Policy&nbsp;Update</h1><p>We published the report &amp; the annex.</p>
    <!-- a comment -->
  </body></html>`;
  const text = extractMainText(html);
  assert.ok(!text.includes("alert"));
  assert.ok(!text.includes("a{b}"));
  assert.match(text, /Policy Update/);
  assert.match(text, /report & the annex/);
});

test("sentence diff reports counts and bounded samples — never a motive", () => {
  const prev = "We will cut waiting lists. Funding is confirmed. The plan is published.";
  const next = "We will cut waiting lists. The plan is published. A new clinic opens in June.";
  const d = diffSentences(prev, next);
  assert.equal(d.kept, 2);
  assert.equal(d.removedCount, 1);
  assert.equal(d.addedCount, 1);
  assert.deepEqual(d.removed, ["Funding is confirmed."]);
  assert.deepEqual(d.added, ["A new clinic opens in June."]);
  assert.equal(Object.keys(d).includes("intent"), false);
});

test("URL validation refuses anything that is not a public http(s) page", () => {
  assert.equal(validatePinUrl("https://www.gov.uk/policy").ok, true);
  assert.equal(validatePinUrl("http://example.org/x?y=1").ok, true);
  assert.equal(validatePinUrl("javascript:alert(1)").ok, false);
  assert.equal(validatePinUrl("ftp://example.org").ok, false);
  assert.equal(validatePinUrl("https://user:pass@example.org").ok, false);
  assert.equal(validatePinUrl("http://localhost:8000/x").error, "private");
  assert.equal(validatePinUrl("http://192.168.1.5/x").error, "private");
  assert.equal(validatePinUrl("not a url").ok, false);
});

// ── the wire contract ───────────────────────────────────────────────────

test("normalizeFetch reads the production {pages} shape", () => {
  const n = normalizeFetch(
    {
      pages: [
        { url: "https://x.example/a", ok: true, final_url: "https://x.example/a/", title: "A", content: "Hello there.", truncated: false, error: null },
      ],
      quota_consumed: 1,
    },
    "https://x.example/a",
  );
  assert.equal(n.ok, true);
  assert.equal(n.text, "Hello there.");
  assert.equal(n.plain, true);
  assert.equal(n.title, "A");
});

test("normalizeFetch still tolerates the older {results} shape", () => {
  const n = normalizeFetch(
    { results: [{ url: "https://x.example/a", text: "Legacy text." }] },
    "https://x.example/a",
  );
  assert.equal(n.ok, true);
  assert.equal(n.text, "Legacy text.");
});

test("normalizeFetch keeps HTML distinct from plain text", () => {
  const n = normalizeFetch(
    { pages: [{ url: "https://x.example/a", ok: true, html: "<p>Marked up.</p>" }] },
    "https://x.example/a",
  );
  assert.equal(n.ok, true);
  assert.equal(n.plain, false);
});

test("a per-page failure becomes a coded refusal, not empty text", () => {
  assert.equal(normalizeFetch({ pages: [{ url: "u", ok: false, error: "HTTP_403" }] }, "u").code, "http_403");
  assert.equal(normalizeFetch({ pages: [{ url: "u", ok: false, error: "SSRF_BLOCKED" }] }, "u").code, "blocked");
  assert.equal(
    normalizeFetch({ pages: [{ url: "u", ok: false, error: "UNSUPPORTED_CONTENT_TYPE:application/pdf" }] }, "u").code,
    "unsupported",
  );
  assert.equal(normalizeFetch({ pages: [] }, "u").code, "shape");
});

// ── pinning ─────────────────────────────────────────────────────────────

test("a pin stores a dated baseline: everything kept, nothing changed", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ content: PAGE_A, title: "Policy" }) });
  const r = await pinUrl(anna, { url: "https://www.gov.uk/policy", title: "Policy" }, 1730000000000);
  assert.equal(r.ok, true);
  const pin = r.pin;
  assert.equal(pin.checks.length, 1);
  assert.equal(pin.checks[0].keptCount, pin.checks[0].sentenceCount);
  assert.equal(pin.checks[0].removedCount, 0);
  assert.equal(pin.checks[0].addedCount, 0);
  const stored = await listPins(anna);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].url, "https://www.gov.uk/policy");
  assert.equal(anna.calls.fetch.length, 1, "one fetch per pin, no more");
});

test("the fetch asks for the full pin cap and a bounded timeout", async () => {
  const anna = fakeAnna({ fetchPage: () => PAGE_A });
  await pinUrl(anna, { url: "https://www.gov.uk/policy" });
  assert.equal(anna.calls.fetch[0].max_chars, PIN_TEXT_CAP);
  assert.equal(anna.calls.fetchOpts[0].timeoutMs, 45_000);
});

test("a check finds the change and stores only counts and bounded samples", async () => {
  let n = 0;
  const pages = [
    PAGE_A,
    PAGE_A.replace("Funding is confirmed.", "Funding is under review."),
  ];
  const anna = fakeAnna({ fetchPage: () => pages[Math.min(n++, pages.length - 1)] });
  const r = await pinUrl(anna, { url: "https://www.gov.uk/policy" }, 1730000000000);
  const updated = await checkPin(anna, r.pin, 1730000600000);
  const last = updated.checks[updated.checks.length - 1];
  assert.equal(last.status, "changed");
  assert.equal(last.keptCount, 1);
  assert.equal(last.removedCount, 1);
  assert.equal(last.addedCount, 1);
  assert.deepEqual(last.removed, ["Funding is confirmed."]);
  assert.match(last.added[0], /under review/);
  assert.equal(anna.calls.fetch.length, 2, "one fetch per action");
});

test("an unchanged page reports unchanged — and never 'verified'", async () => {
  const anna = fakeAnna({ fetchPage: () => PAGE_A });
  const r = await pinUrl(anna, { url: "https://www.gov.uk/policy" }, 1730000000000);
  const updated = await checkPin(anna, r.pin, 1730000600000);
  const last = updated.checks[updated.checks.length - 1];
  assert.equal(last.status, "unchanged");
  assert.ok(!pinStatusLine(updated).includes("verified"));
  assert.match(pinStatusLine(updated), /no change found/);
});

test("pin history is bounded and text is capped", async () => {
  const pin = buildPin("https://x.example", "x", "a".repeat(40_000), 1);
  assert.ok(pin.checks[0].text.length <= PIN_TEXT_CAP);
  for (let i = 0; i < PIN_HISTORY + 3; i++) {
    appendCheck(pin, `text number ${i} here.`, i + 10);
  }
  assert.equal(pin.checks.length, PIN_HISTORY);
  assert.equal(pin.checks[0].at, 10 + PIN_HISTORY + 3 - PIN_HISTORY);
});

test("duplicate and invalid pins are refused without a fetch", async () => {
  const anna = fakeAnna({ fetchPage: () => PAGE_A });
  const first = await pinUrl(anna, { url: "https://www.gov.uk/policy" });
  assert.equal(first.ok, true);
  const dup = await pinUrl(anna, { url: "https://www.gov.uk/policy" });
  assert.equal(dup.ok, false);
  assert.equal(dup.error, "duplicate");
  const bad = await pinUrl(anna, { url: "http://localhost/x" });
  assert.equal(bad.ok, false);
  assert.equal(bad.error, "private");
  assert.equal(anna.calls.fetch.length, 1, "refusals fetch nothing");
});

test("a trailing slash is the same page — not a second pin", () => {
  assert.equal(sameUrl("https://civicord.pages.dev/constituencies/exeter", "https://civicord.pages.dev/constituencies/exeter/"), true);
  assert.equal(normalizeUrlKey("https://Civicord.Pages.dev/a/"), "https://civicord.pages.dev/a");
});

test("a failed fetch stores nothing and reports the host code", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ error: "HTTP_403" }) });
  const r = await pinUrl(anna, { url: "https://down.example/policy" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "http_403");
  assert.equal((await listPins(anna)).length, 0);
});

test("an unsupported file type is its own refusal", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ error: "UNSUPPORTED_CONTENT_TYPE:application/pdf" }) });
  const r = await pinUrl(anna, { url: "https://x.example/report.pdf" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "unsupported");
  assert.equal((await listPins(anna)).length, 0);
});

test("a page with no readable text is a no_text refusal", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ content: "   " }) });
  const r = await pinUrl(anna, { url: "https://x.example/empty" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "no_text");
});

test("an ungranted web access reports the grant state, not a fetch failure", async () => {
  const anna = fakeAnna();
  anna.web.fetch = async () => {
    const e = new Error("app not granted web access");
    e.code = "APP_ERR_NOT_GRANTED";
    throw e;
  };
  const r = await pinUrl(anna, { url: "https://x.example/policy" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "grant");
  assert.equal((await listPins(anna)).length, 0);
});

test("an exhausted host quota reports the quota state, not a fetch failure", async () => {
  const anna = fakeAnna();
  anna.web.fetch = async () => {
    const e = new Error("Quota exhausted, unable to continue using Anna service.");
    e.code = "APP_ERR_QUOTA_EXCEEDED";
    throw e;
  };
  const r = await pinUrl(anna, { url: "https://x.example/policy" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "quota");
  assert.equal((await listPins(anna)).length, 0);
});

test("fetchPage normalizes the host shapes and refuses empty text", async () => {
  const anna = fakeAnna({ fetchPage: () => "hello" });
  const page = await fetchPage(anna, "https://x.example");
  assert.equal(page.text, "hello");
  assert.equal(page.plain, true);

  const noHost = fakeAnna();
  delete noHost.web;
  await assert.rejects(() => fetchPage(noHost, "https://x.example"), /web.fetch/);
});

// ── Civicord's own records ──────────────────────────────────────────────

test("recordSlugFromUrl recognises the app's own record URLs", () => {
  assert.equal(recordSlugFromUrl(EXETER_URL), "exeter");
  assert.equal(recordSlugFromUrl("https://civicord.pages.dev/constituencies/exeter"), "exeter");
  assert.equal(recordSlugFromUrl("http://CIVICORD.pages.dev/constituencies/Exeter/"), "exeter");
  assert.equal(recordSlugFromUrl("https://civicord.pages.dev/browse"), null);
  assert.equal(recordSlugFromUrl("https://example.com/constituencies/exeter"), null);
  assert.equal(recordSlugFromUrl("ftp://civicord.pages.dev/constituencies/exeter"), null);
});

test("the review repro: the Exeter record pins through the live fetch", async () => {
  const anna = fakeAnna({
    fetchPage: () => ({ content: "Exeter — Civicord. Three of three sites responding. One redirected.", title: "Exeter — Civicord" }),
  });
  const r = await pinUrl(anna, { url: EXETER_URL }, 1730000000000);
  assert.equal(r.ok, true);
  assert.equal(r.pin.title, "Exeter — Civicord");
  assert.equal((await listPins(anna)).length, 1);
});

test("the review repro: example.com pins through the live fetch", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ content: "Example Domain. This domain is for use in illustrative examples.", title: "Example Domain" }) });
  const r = await pinUrl(anna, { url: "https://example.com/" });
  assert.equal(r.ok, true);
  assert.equal((await listPins(anna)).length, 1);
});

test("the app's own record still pins when the live fetch is refused", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ error: "HTTP_403" }) });
  const r = await pinUrl(
    anna,
    {
      url: EXETER_URL,
      recordText: (slug) => (slug === "exeter" ? buildRecordSnapshot(exeter, index) : null),
    },
    1730000000000,
  );
  assert.equal(r.ok, true);
  assert.equal(r.pin.via, "bundle");
  assert.equal(r.fallback.code, "http_403");
  assert.equal(r.fallback.raw, "HTTP_403");
  assert.equal(r.pin.checks.length, 1);
  assert.match(r.pin.checks[0].text, /Civicord public record — Exeter/);
  assert.match(pinStatusLine(r.pin), /committed record/);
  assert.match(pinStatusLine(r.pin), /HTTP_403|http_403/);
  assert.equal(anna.calls.fetch.length, 1, "one attempt, then the bundled fallback");
});

test("a non-Civicord page gets no bundled fallback", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ error: "HTTP_403" }) });
  const r = await pinUrl(
    anna,
    { url: "https://example.com/x", recordText: () => buildRecordSnapshot(exeter, index) },
  );
  assert.equal(r.ok, false);
  assert.equal(r.error, "http_403");
  assert.equal((await listPins(anna)).length, 0);
});

test("hashText is deterministic and detects change", () => {
  assert.equal(hashText("same text"), hashText("same text"));
  assert.notEqual(hashText("same text"), hashText("same texts"));
  assert.match(hashText("x"), /^[0-9a-f]{8}$/);
});

test("the limits travel with every pin and citation", () => {
  assert.ok(PIN_LIMITS.length >= 3);
  assert.ok(PIN_LIMITS.some((l) => /private individuals/i.test(l)));
  assert.ok(PIN_LIMITS.some((l) => /not proof of removal/i.test(l)));
  const pin = buildPin("https://x.example", "x", "One sentence. Two sentences.", 5);
  const line = pinStatusLine(pin);
  assert.ok(!line.includes("because"));
});
