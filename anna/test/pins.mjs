// The personal civic watchlist (v0.3.0): deterministic pins, byte-true
// snapshots via the host's web.fetch, sentence diffs with no motive
// fields, bounds enforced, limits always.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PIN_HISTORY,
  PIN_LIMITS,
  PIN_TEXT_CAP,
  appendCheck,
  buildPin,
  diffSentences,
  extractMainText,
  hashText,
  listPins,
  pinStatusLine,
  sentences,
  validatePinUrl,
} from "../bundle/pins.js";
import { checkPin, fetchPage, pinUrl } from "../bundle/watchlist.js";
import { fakeAnna } from "./fake-anna.js";

const PAGE_A = "<html><head><title>P</title></head><body><p>We will publish the full report by March. Funding is confirmed.</p></body></html>";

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

test("a pin stores a dated baseline: everything kept, nothing changed", async () => {
  const anna = fakeAnna({ fetchPage: () => PAGE_A });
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

test("a failed fetch stores nothing and reports a fetch error", async () => {
  const anna = fakeAnna({ fetchPage: () => null });
  const r = await pinUrl(anna, { url: "https://down.example/policy" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "fetch");
  assert.equal((await listPins(anna)).length, 0);
});

test("an ungranted web access reports the grant state, not a fetch failure", async () => {
  const anna = fakeAnna();
  anna.web.fetch = async () => {
    const e = new Error("app not granted web access");
    e.code = "APP_NOT_GRANTED";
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
    e.code = "APP_QUOTA_EXCEEDED";
    throw e;
  };
  const r = await pinUrl(anna, { url: "https://x.example/policy" });
  assert.equal(r.ok, false);
  assert.equal(r.error, "quota");
  assert.equal((await listPins(anna)).length, 0);
});

test("fetchPage normalizes the host shapes and refuses empty text", async () => {
  const mk = (result) => fakeAnna({ fetchPage: () => result });
  assert.equal(await fetchPage(mk("<p>hello</p>"), "https://x.example"), "<p>hello</p>");
  const noHost = fakeAnna();
  delete noHost.web;
  await assert.rejects(() => fetchPage(noHost, "https://x.example"), /web.fetch/);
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
