// Reviewer-as-fuzzer matrix: URL variance, payload variance, environment
// variance. Cheap, deterministic, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validatePinUrl, sameUrl, recordSlugFromUrl, diffSentences } from "../bundle/pins.js";
import { normalizeFetch, pinUrl } from "../bundle/watchlist.js";
import { shortlist, noMatchInfo, routePayload, planAsk } from "../bundle/route.js";
import { fakeAnna } from "./fake-anna.js";

const here = dirname(fileURLToPath(import.meta.url));
const index = JSON.parse(readFileSync(join(here, "..", "bundle", "data", "index.json"), "utf8"));

test("URL forms: scheme, case, slash, query, fragment", () => {
  assert.equal(validatePinUrl("http://example.com/x").ok, true);
  assert.equal(validatePinUrl("https://example.com/x").ok, true);
  assert.equal(validatePinUrl("HTTPS://EXAMPLE.COM/X").ok, true);
  assert.ok(sameUrl("https://civicord.pages.dev/constituencies/exeter", "https://civicord.pages.dev/constituencies/exeter/"));
  // Paths stay case-sensitive (URL spec); record slugs fold case at recognition time instead.
  assert.ok(!sameUrl("https://civicord.pages.dev/constituencies/Exeter/", "https://civicord.pages.dev/constituencies/exeter/"));
  assert.equal(recordSlugFromUrl("https://civicord.pages.dev/constituencies/Exeter/"), "exeter");
  // Query string is significant; fragment/visual case folds on host.
  assert.ok(!sameUrl("https://x.example/a?b=1", "https://x.example/a?b=2"));
  assert.equal(validatePinUrl("https://example.com:443/x?q=1#frag").ok, true);
  assert.equal(recordSlugFromUrl("https://civicord.pages.dev/constituencies/Exeter/?q=1"), "exeter", "query params do not hide the record slug");
  assert.equal(recordSlugFromUrl("https://civicord.pages.dev/constituencies/exeter/"), "exeter");
});

test("URL refusals: private, credentials, non-http", () => {
  for (const u of ["http://localhost/x", "http://127.0.0.1/x", "http://10.0.0.1/x", "http://192.168.1.1/x", "http://172.16.0.1/x"]) {
    assert.equal(validatePinUrl(u).error, "private", u);
  }
  assert.equal(validatePinUrl("javascript:alert(1)").ok, false);
  assert.equal(validatePinUrl("ftp://example.com/x").ok, false);
  assert.equal(validatePinUrl("https://user:pass@example.com/").error, "url");
  assert.equal(validatePinUrl("not a url").ok, false);
  assert.equal(validatePinUrl("").ok, false);
});

test("payload variance: types, empties, 10k strings", () => {
  assert.equal(routePayload(null, index), null);
  assert.equal(routePayload({}, index), null);
  assert.equal(routePayload({ seat: 42 }, index), null);
  assert.equal(routePayload({ slug: ["exeter"] }, index), null);
  assert.equal(routePayload({ seat: "   " }, index), null);
  assert.equal(routePayload({ question: "" }, index), null);
  const big = "x".repeat(10_000);
  const r = routePayload({ question: big }, index);
  assert.equal(r.kind, "prefill");
  const info = noMatchInfo(big, index, "question");
  assert.ok(info.displayedQuery.length <= 141, "panel query is capped");
  assert.equal(info.query.length, 500, "full query kept for logs, capped at 500");
  assert.ok(!info.explain.includes(big.slice(500)), "huge payload cannot blow out the panel");
});

test("shortlist variance: empty, party-only, surname, plan kinds", () => {
  assert.deepEqual(shortlist("", index), []);
  assert.deepEqual(shortlist("conservative", index), [], "party alone never qualifies");
  assert.ok(shortlist("what happened to chris green's website", index).length > 0);
  assert.equal(planAsk("zzzzz qqqqq nowhere", index).kind, "no-match");
  const one = planAsk("Gravesham", index);
  // Gravesham alone may match one or several seats; either way no model is needed for the decision itself.
  assert.ok(["direct", "model"].includes(one.kind));
  const none = planAsk("QA nonexistent constituency 9438", index);
  assert.equal(none.kind, "no-match");
  assert.equal(none.short.length, 0);
});

test("environment variance: no web grant, quota, storage full, no text", async () => {
  const noWeb = fakeAnna();
  delete noWeb.web;
  const r1 = await pinUrl(noWeb, { url: "https://x.example/a" });
  assert.equal(r1.ok, false);

  const quota = fakeAnna();
  quota.web.fetch = async () => { const e = new Error("Quota exhausted"); e.code = "APP_ERR_QUOTA_EXCEEDED"; throw e; };
  const r2 = await pinUrl(quota, { url: "https://x.example/a" });
  assert.equal(r2.error, "quota");

  const grant = fakeAnna();
  grant.web.fetch = async () => { const e = new Error("not granted"); e.code = "APP_ERR_NOT_GRANTED"; throw e; };
  const r3 = await pinUrl(grant, { url: "https://x.example/a" });
  assert.equal(r3.error, "grant");

  const full = fakeAnna({ fetchPage: () => "Some page text here." });
  full.storage.set = async () => { const e = new Error("storage full"); e.code = "STORAGE_QUOTA"; throw e; };
  await assert.rejects(() => pinUrl(full, { url: "https://x.example/a" }), /storage|quota|full/i);

  const empty = fakeAnna({ fetchPage: () => "   " });
  const r5 = await pinUrl(empty, { url: "https://x.example/a" });
  assert.equal(r5.error, "no_text");
});

test("page variance: PDF, image, redirect loop, timeout, SPA shell", () => {
  assert.equal(normalizeFetch({ pages: [{ url: "u", ok: false, error: "UNSUPPORTED_CONTENT_TYPE:application/pdf" }] }, "u").code, "unsupported");
  assert.equal(normalizeFetch({ pages: [{ url: "u", ok: false, error: "TOO_MANY_REDIRECTS" }] }, "u").code, "redirects");
  assert.equal(normalizeFetch({ pages: [{ url: "u", ok: false, error: "TIMEOUT" }] }, "u").code, "timeout");
  assert.equal(normalizeFetch({ pages: [{ url: "u", ok: true, content: "<div id=root></div><script src=/app.js></script>", title: "App" }] }, "u").plain, true);
  // Multiset diff: duplicates and reorderings report honestly.
  const d = diffSentences("Funding is confirmed. Funding is confirmed. The plan is published.", "Funding is confirmed. The plan is published. The plan is published.");
  assert.equal(d.removedCount, 1);
  assert.equal(d.addedCount, 1);
  const reorder = diffSentences(
    "Funding is confirmed. The plan is published. A new clinic opens in June.",
    "A new clinic opens in June. The plan is published. Funding is confirmed.",
  );
  assert.equal(reorder.removedCount, 0, "reorder is not a change");
  assert.equal(reorder.addedCount, 0);
});
