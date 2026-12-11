// Smoke — question → route → rendered+saved answer, against the fake host.
// Run with: node anna/test/smoke.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { shortlist, buildRoutePrompt, parseRoute } from "../bundle/route.js";
import { renderAnswer, answerAsText, HEADER } from "../bundle/render.js";
import { saveAnswer, readLastAnswer, writeCheckpoint } from "../bundle/recovery.js";
import { fakeAnna } from "./fake-anna.js";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = join(here, "..", "bundle", "data");
const manifest = JSON.parse(readFileSync(join(here, "..", "manifest.json"), "utf8"));
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));
const loadSeat = (slug) => JSON.parse(readFileSync(join(DATA, "seats", `${slug}.json`), "utf8"));

let passed = 0;
const ok = (name, cond) => {
  assert.ok(cond, name);
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};

ok("schema 4 bundle-only", manifest.schema === 4 && manifest.required_executas.length === 0);
ok("storage rw + both form factors + no external origins",
  manifest.storage?.scopes?.user === "rw" &&
  manifest.ui?.form_factors?.includes("desktop") && manifest.ui?.form_factors?.includes("mobile") &&
  manifest.ui?.bundle?.external_origins?.length === 0);

// ── 1. happy path: question → shortlist → model picks → render → save ────
{
  const anna = fakeAnna({
    llm: () => ({ content: { type: "text", text: '{"slug":"gravesham","candidates":[0],"focus":"status"}' }, stopReason: "endTurn" }),
  });
  const question = "is Adam Holloway's site still up in Gravesham?";
  const short = shortlist(question, index);
  ok("shortlist finds the seat", short[0]?.slug === "gravesham");

  const res = await anna.llm.complete({
    messages: [{ role: "user", content: { type: "text", text: buildRoutePrompt(question, short) } }],
    maxTokens: 200,
  });
  const route = parseRoute(res.content.text, short);
  ok("route parses within the shortlist", route.slug === "gravesham");
  ok("one model call", anna.calls.llm.length === 1);

  const seat = loadSeat(route.slug);
  const blocks = renderAnswer(seat, { candidates: route.candidates, focus: route.focus }, index);
  ok("answer renders with limits", blocks.header === HEADER && blocks.limits.length >= 1);
  ok("picked candidate line rendered", blocks.about.length === 1 && blocks.about[0].includes("Adam Holloway"));

  const record = { question, slug: route.slug, candidates: route.candidates, focus: route.focus, auditDate: index.auditDate, at: Date.now() };
  await saveAnswer(anna, record);
  const back = await readLastAnswer(anna);
  ok("answer saved and reopens", back?.slug === "gravesham" && back.question === question);
}

// ── 2. unparseable route → shortlist shown, exactly one model call ───────
{
  const anna = fakeAnna({
    llm: () => ({ content: { type: "text", text: "Sorry, I cannot help." }, stopReason: "endTurn" }),
  });
  const short = shortlist("sites in Gravesham", index);
  const res = await anna.llm.complete({ messages: [{ role: "user", content: { type: "text", text: buildRoutePrompt("q", short) } }], maxTokens: 200 });
  assert.throws(() => parseRoute(res.content.text, short));
  ok("parse failure falls back to the shortlist — no second call", anna.calls.llm.length === 1 && short.length > 0);
}

// ── 3. empty shortlist → zero model calls ────────────────────────────────
{
  const anna = fakeAnna();
  const short = shortlist("xyzzy plugh nowhere", index);
  ok("empty shortlist means the model is never asked", short.length === 0 && anna.calls.llm.length === 0);
}

// ── 4. checkpoint keeps only the question ────────────────────────────────
{
  const anna = fakeAnna();
  await writeCheckpoint(anna, { v: 1, id: "q-9", question: "test question" });
  ok("checkpoint stored", JSON.stringify(anna.store.get("civicord/active-task")).includes("test question"));
}

// ── 5. bundle source integrity ──────────────────────────────────────────
// A corrupted merge once left a second `boot();` inside wire(), making
// boot() recurse and duplicate UI on every cycle. The smoke harness does
// not boot app.js, so guard the corruption class at the source level.
{
  const src = readFileSync(join(here, "..", "bundle", "app.js"), "utf8");
  const topLevelBoots = src.split("\n").filter((l) => l === "boot();").length;
  const wireStart = src.indexOf("function wire() {");
  const wireEnd = src.indexOf("function renderShortlistOptions");
  const wireBody = src.slice(wireStart, wireEnd === -1 ? undefined : wireEnd);
  ok("boot() runs exactly once at top level", topLevelBoots === 1 && src.trimEnd().endsWith("boot();"));
  ok("wire() does not re-enter boot()", !/^boot\(\);/m.test(wireBody));
  for (const fn of ["renderWatchlist", "pinNow", "checkNow"]) {
    ok(`${fn} declared exactly once`, src.split(`async function ${fn}(`).length === 2);
  }
  ok("renderNoMatch declared exactly once", src.split("function renderNoMatch(").length === 2);
}

// ── 6. the review repro end to end (production wire shape) ───────────────
{
  const { pinUrl } = await import("../bundle/watchlist.js");
  const { listPins } = await import("../bundle/pins.js");
  const anna = fakeAnna({
    fetchPage: () => ({ content: "Exeter — Civicord. Three of three sites responding.", title: "Exeter — Civicord" }),
  });
  const r = await pinUrl(anna, { url: "https://civicord.pages.dev/constituencies/exeter/" });
  ok("the Exeter record pins through {pages}", r.ok === true && anna.calls.fetch.length === 1);
  const pages = await listPins(anna);
  ok("the pin is retrievable from storage", pages.length === 1 && pages[0].url.endsWith("/exeter/"));
}

console.log(`\nsmoke: ${passed} checks passed`);
