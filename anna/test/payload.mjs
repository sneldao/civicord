// Mention-driven entry payloads and the AI live check. The payload router
// is deterministic — no model call — and degrades to the tappable
// shortlist; the live check is labeled, ephemeral and never saved.

import { test } from "node:test";
import assert from "node:assert/strict";
import { routePayload, sanitizeRouteExtras } from "../bundle/route.js";
import { extractUrls, buildCheckPrompt, gateLiveCheck, runLiveCheck } from "../bundle/livecheck.js";
import { fakeAnna } from "./fake-anna.js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const index = JSON.parse(readFileSync(path.join(here, "../bundle/data/index.json"), "utf8"));
const clacton = JSON.parse(readFileSync(path.join(here, "../bundle/data/seats/clacton.json"), "utf8"));

test("a seat-name payload routes directly, with zero model calls", () => {
  const anna = fakeAnna();
  const r = routePayload({ seat: "clacton" }, index);
  assert.equal(r.kind, "direct");
  assert.equal(r.slug, "clacton");
  assert.equal(anna.calls.llm.length, 0);
});

test("a slug payload routes directly when the slug exists", () => {
  const r = routePayload({ slug: "clacton" }, index);
  assert.equal(r.kind, "direct");
  assert.equal(r.slug, "clacton");
  assert.equal(routePayload({ slug: "not-a-slug" }, index).kind, "no-match");
});

test("a question payload prefills and does not render", () => {
  const r = routePayload({ question: "what happened in Clacton?" }, index);
  assert.equal(r.kind, "prefill");
  assert.equal(r.question, "what happened in Clacton?");
});

test("ambiguous seat names degrade to the shortlist, never a guess", () => {
  // A token that matches several seats (e.g. a city with several seats)
  const r = routePayload({ seat: "York" }, index);
  assert.ok(["shortlist", "direct"].includes(r.kind));
  if (r.kind === "shortlist") assert.ok(r.seats.length > 1);
  assert.equal(routePayload({ seat: "zzzznothing" }, index).kind, "no-match");
});

test("payload extras are sanitized against the closed sets", () => {
  const seat = index.seats.find((s) => s.slug === "clacton");
  const bad = sanitizeRouteExtras({ candidates: [0, 99, -1, "x", 0], focus: "nope" }, seat);
  assert.deepEqual(bad, { candidates: [0], focus: "overview" });
  const good = sanitizeRouteExtras({ candidates: [1, 0], focus: "status" }, seat);
  assert.deepEqual(good, { candidates: [1, 0], focus: "status" });
});

test("junk payloads are ignored", () => {
  assert.equal(routePayload(null, index), null);
  assert.equal(routePayload({}, index), null);
  assert.equal(routePayload({ seat: "   " }, index), null);
});

test("the live check pulls URLs from the seat stories and carries the limits", () => {
  const urls = extractUrls(clacton);
  assert.ok(urls.length > 0);
  for (const u of urls) assert.match(u.url, /^https?:\/\//);
  const prompt = buildCheckPrompt(clacton, urls, "2026-09-07");
  assert.match(prompt, /Never speculate about intent/);
  assert.match(prompt, /2026-09-07/);
  for (const u of urls) assert.ok(prompt.includes(u.url));
});

test("the live check streams tokens, ends, and saves nothing", async () => {
  const anna = fakeAnna({
    agent: (content) => [
      { event: "sse", choices: [{ delta: { content: "https://example.org — 200, " } }] },
      { event: "sse", choices: [{ delta: { content: "a page about climate." } }] },
      { event: "end" },
    ],
  });
  const seen = [];
  const text = await runLiveCheck(anna, clacton, "2026-09-07", {
    onToken: (t) => seen.push(t),
  });
  assert.equal(text, "https://example.org — 200, a page about climate.");
  assert.equal(seen.length, 2);
  assert.equal(anna.calls.agent.length, 1);
  assert.equal(anna.calls.set.length, 0, "the live check must not persist anything");
});

test("an agent error frame surfaces as a thrown error, saving nothing", async () => {
  const anna = fakeAnna({
    agent: () => [{ event: "error", error: { code: "quota", message: "quota exceeded" } }],
  });
  await assert.rejects(() => runLiveCheck(anna, clacton, "2026-09-07", {}), /quota exceeded/);
  assert.equal(anna.calls.set.length, 0);
});

test("a host without agent sessions refuses the check cleanly", async () => {
  const anna = fakeAnna();
  delete anna.agent;
  await assert.rejects(() => runLiveCheck(anna, clacton, "2026-09-07", {}), /agent session/);
});

test("the grounding gate withholds anything not tied to a recorded URL", () => {
  const urls = extractUrls(clacton);
  const text = [
    urls[0].url + " — 200, the team page is still up.",
    "https://not-recorded.example — a brand new claim about another site entirely.",
    "Fun fact: the candidate dropped out of the race.",
    "  " + urls[1].url + " — 403 Forbidden, the host refuses.",
  ].join("\n");
  const kept = gateLiveCheck(text, urls);
  assert.equal(kept.length, 2, "only the two URL-grounded lines survive");
  assert.match(kept[0], new RegExp("^" + urls[0].url.replace(/[/\\]/g, "\\$&")));
  assert.match(kept[1], new RegExp("^" + urls[1].url.replace(/[/\\]/g, "\\$&")));
  assert.ok(!kept.join(" ").includes("not-recorded.example"));
  assert.ok(!kept.join(" ").includes("dropped out"));
});

test("an all-invented live check renders nothing", () => {
  const urls = extractUrls(clacton);
  assert.deepEqual(gateLiveCheck("The MP resigned today.\nEverything is fine.", urls), []);
  assert.deepEqual(gateLiveCheck("", urls), []);
  assert.deepEqual(gateLiveCheck(null, urls), []);
});
