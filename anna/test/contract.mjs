// Contract sentinel — the fake host must mirror the production wire shape,
// not the app's guess. Fails when the host changes keys, so the next
// silent contract drift breaks the build instead of the reviewer's pin.
//
// Sources pinned in bundle/wire.js:
//   @anna-ai/app-runtime v0.29.0 (`web` namespace docs) + anna-app-runtime-local.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { WIRE_SHAPE } from "../bundle/wire.js";
import { normalizeFetch } from "../bundle/watchlist.js";
import { PIN_MAX, isRecordHost, recordSlugFromUrl } from "../bundle/pins.js";
import { fakeAnna } from "./fake-anna.js";

const here = dirname(fileURLToPath(import.meta.url));
const sdkSrc = readFileSync(join(here, "fake-sdk.js"), "utf8");
const hostSrc = readFileSync(join(here, "fake-host-server.mjs"), "utf8");
const wireSrc = readFileSync(join(here, "..", "bundle", "wire.js"), "utf8");

test("WIRE_SHAPE tracks the production web.fetch contract", () => {
  assert.deepEqual(WIRE_SHAPE.fetch.response, ["pages", "quota_consumed"]);
  assert.ok(WIRE_SHAPE.fetch.page.includes("content"));
  assert.ok(WIRE_SHAPE.fetch.page.includes("error"));
  assert.ok(!WIRE_SHAPE.fetch.response.includes("results"), "results is the search shape, not fetch");
  // The source comment names the SDK version so the next upgrade re-reads it.
  assert.match(wireSrc, /v0\.29\.0/);
});

test("the node fake returns exactly the production keys", async () => {
  const anna = fakeAnna({ fetchPage: () => ({ content: "Hello there.", title: "T" }) });
  const raw = await anna.web.fetch({ urls: ["https://x.example/a"], max_chars: 1000 }, { timeoutMs: 1 });
  assert.deepEqual(Object.keys(raw).sort(), ["pages", "quota_consumed"].sort());
  assert.deepEqual(
    Object.keys(raw.pages[0]).sort(),
    ["url", "ok", "final_url", "title", "content", "truncated", "error"].sort(),
  );
  // The adapter reads that shape without loss.
  const n = normalizeFetch(raw, "https://x.example/a");
  assert.equal(n.ok, true);
  assert.equal(n.text, "Hello there.");
});

test("the capture fake (fake-sdk + fake-host-server) offers web.fetch in the production shape", async () => {
  assert.match(sdkSrc, /web:\s*\{[\s\S]*fetch/, "fake-sdk must expose web.fetch or listing captures skip pinning");
  assert.match(hostSrc, /__fetch/, "fake host must answer /__fetch");
  assert.match(hostSrc, /quota_consumed/, "fake host /__fetch must return quota_consumed");
  assert.match(hostSrc, /pages/, "fake host /__fetch must return pages");
});

test("record-host recognition cannot drift from the bundled snapshot", async () => {
  const index = JSON.parse(readFileSync(join(here, "..", "bundle", "data", "index.json"), "utf8"));
  assert.ok(index.seats.length > 0);
  for (const host of ["civicord.pages.dev", "www.civicord.pages.dev", "CIVICORD.PAGES.DEV"]) {
    assert.equal(isRecordHost(host), true, host);
  }
  assert.equal(isRecordHost("example.com"), false);
  // Every bundled seat slug round-trips through the recogniser.
  for (const seat of index.seats.slice(0, 25)) {
    const url = `https://civicord.pages.dev/constituencies/${seat.slug}/`;
    assert.equal(recordSlugFromUrl(url), seat.slug, url);
  }
});

test("recorded wire fixtures replay through the adapter", () => {
  const exeter = JSON.parse(readFileSync(join(here, "fixtures", "wire", "fetch-exeter.json"), "utf8"));
  const n = normalizeFetch(exeter, "https://civicord.pages.dev/constituencies/exeter/");
  assert.equal(n.ok, true);
  assert.match(n.text, /Three of three sites/);
  const refused = JSON.parse(readFileSync(join(here, "fixtures", "wire", "fetch-refused.json"), "utf8"));
  const r = normalizeFetch(refused, "https://down.example/policy");
  assert.equal(r.ok, false);
  assert.equal(r.code, "http_403");
});

test("pin bound violations fail loudly instead of truncating", async () => {
  const { savePins } = await import("../bundle/pins.js");
  const anna = fakeAnna();
  const tooMany = Array.from({ length: PIN_MAX + 1 }, (_, i) => ({
    v: 1, id: `p${i}`, url: `https://x.example/${i}`, title: "t",
    firstAt: 1, checks: [{ at: 1, hash: "x", status: "ok", chars: 1, sentenceCount: 1, keptCount: 1, removedCount: 0, addedCount: 0, removed: [], added: [], text: "Hi." }],
  }));
  await assert.rejects(() => savePins(anna, tooMany), /pin bound exceeded/);
});
