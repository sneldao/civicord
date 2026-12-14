// v0.4 workspace — the standalone Tier-0 core: offline browse/filter over
// the bundled index, seat/pin dossiers and CSV exports from local text,
// and paste-pinning with NO host fetch/model/agent call. This is the
// standards evidence pack: a hostile fake host (every billable surface
// throws) must not be able to break the core loop.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  OUTCOME_FILTERS,
  parties,
  regions,
  searchSeats,
  seatMatchesOutcome,
  seatSummaryLine,
  seatsToCsv,
  worstSeats,
} from "../bundle/browse.js";
import { pinDiff, pinDossierText, pinsToCsv, seatDossierText } from "../bundle/exporter.js";
import { listPins, pinStatusLine } from "../bundle/pins.js";
import { checkPastedPin, pinLocalText } from "../bundle/watchlist.js";
import { fakeAnna } from "./fake-anna.js";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = join(here, "..", "bundle", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));
const exeter = JSON.parse(readFileSync(join(DATA, "seats", "exeter.json"), "utf8"));

const hostileAnna = () =>
  fakeAnna({
    fetchPage: () => {
      throw new Error("web.fetch must not be called by the Tier-0 core");
    },
    llm: () => {
      throw new Error("llm.complete must not be called by the Tier-0 core");
    },
    agent: () => {
      throw new Error("agent.session must not be called by the Tier-0 core");
    },
  });

test("index carries stats + outcomes for every seat (offline filters)", () => {
  for (const s of index.seats) {
    assert.ok(s.stats && typeof s.stats.sites === "number", s.slug);
    assert.ok(s.outcomes && typeof s.outcomes === "object", s.slug);
  }
  assert.equal(regions(index).length, 12);
  assert.ok(parties(index).includes("Labour Party"));
  assert.ok(OUTCOME_FILTERS.some((f) => f.id === "gone"));
});

test("browse search finds seats by name, candidate and party — locally", () => {
  assert.equal(searchSeats(index, { query: "Gravesham" })[0].slug, "gravesham");
  const byCandidate = searchSeats(index, { query: "Adam Holloway" });
  assert.ok(byCandidate.some((s) => s.slug === "gravesham"));
  assert.equal(searchSeats(index, { query: "xyzzy nowhere seat" }).length, 0);
});

test("browse filters by region, party and outcome", () => {
  const gone = searchSeats(index, { outcome: "gone", limit: 1000 });
  assert.ok(gone.length > 50);
  assert.ok(gone.every((s) => seatMatchesOutcome(s, "gone")));
  const londonLabour = searchSeats(index, { region: "Greater London", party: "Labour Party", limit: 1000 });
  assert.ok(londonLabour.length > 0);
  assert.ok(londonLabour.every((s) => s.region === "Greater London"));
});

test("worst-first ordering is deterministic and severity-led", () => {
  const w1 = worstSeats(index, 8).map((s) => s.slug);
  const w2 = worstSeats(index, 8).map((s) => s.slug);
  assert.deepEqual(w1, w2);
  assert.equal(w1.length, 8);
  assert.ok(seatSummaryLine(worstSeats(index, 1)[0]).includes("gone") || seatSummaryLine(worstSeats(index, 1)[0]).includes("site"));
});

test("seats CSV export carries the filtered list with counts", () => {
  const csv = seatsToCsv(searchSeats(index, { query: "Exeter" }));
  assert.match(csv, /^seat,region,slug,sites,live,gone,redirected,http_error,surname_absent,candidates\n/);
  assert.match(csv, /Exeter,South West,exeter,3,3,0,1,0,1,3/);
});

test("seat dossier export is complete: stats, candidates, limits, record", () => {
  const text = seatDossierText(exeter, index);
  assert.match(text, /Civicord dossier — Exeter/);
  assert.match(text, /AUDIT STATS/);
  assert.match(text, /Steve Race \(Labour Party\)/);
  assert.match(text, /LIMITS — always/);
  assert.match(text, /public ledger of what an automated check could see/);
  assert.match(text, /civicord\.pages\.dev\/constituencies\/exeter/);
});

test("paste-pinning needs no fetch: pin, check, diff — hostile host untouched", async () => {
  const anna = hostileAnna();
  const r = await pinLocalText(anna, {
    label: "Budget statement page",
    text: "The council will publish the budget on Tuesday. Funding is confirmed. Questions close Friday.",
  }, 1730000000000);
  assert.equal(r.ok, true);
  assert.equal(r.pin.via, "paste");
  assert.match(pinStatusLine(r.pin), /pasted text/);
  assert.match(pinStatusLine(r.pin), /no page was fetched/);

  const updated = await checkPastedPin(anna, r.pin, "The council will publish the budget on Tuesday. Funding is under review. Questions close Friday. A consultation opens.", 1730000600000);
  const last = updated.checks[updated.checks.length - 1];
  assert.equal(last.status, "changed");
  assert.equal(last.removedCount, 1);
  assert.equal(last.addedCount, 2); // replacement sentence + the consultation line
  assert.equal(last.source, "paste");

  const diff = pinDiff(updated);
  assert.deepEqual(diff.removed, ["Funding is confirmed."]);
  assert.equal(diff.added.length, 2);

  // The hostile surfaces were never touched: storage only.
  assert.equal((anna.calls.fetch ?? []).length, 0);
  assert.equal(anna.calls.llm.length, 0);
  assert.equal(anna.calls.agent.length, 0);
  assert.equal((await listPins(anna)).length, 1);
});

test("paste-pin refusals: empty text, bad URL, duplicate, full", async () => {
  const anna = hostileAnna();
  assert.equal((await pinLocalText(anna, { label: "x", text: "  " })).error, "no_text");
  assert.equal((await pinLocalText(anna, { label: "x", url: "http://localhost/x", text: "Hello world." })).error, "private");
  const ok = await pinLocalText(anna, { label: "P", url: "https://www.gov.uk/policy", text: "One sentence here." });
  assert.equal(ok.ok, true);
  assert.equal((await pinLocalText(anna, { label: "P2", url: "https://www.gov.uk/policy/", text: "Different text here." })).error, "duplicate");
});

test("pin dossier + CSV exports carry history, diff, snapshot and limits", async () => {
  const anna = hostileAnna();
  const r = await pinLocalText(anna, { label: "Policy page", url: "https://www.gov.uk/policy", text: "Alpha sentence. Beta sentence." }, 1730000000000);
  const updated = await checkPastedPin(anna, r.pin, "Alpha sentence. Gamma sentence.", 1730000600000);
  const text = pinDossierText(updated);
  assert.match(text, /HISTORY/);
  assert.match(text, /No longer found:/);
  assert.match(text, /- Beta sentence\./);
  assert.match(text, /\+ Gamma sentence\./);
  assert.match(text, /LATEST SNAPSHOT TEXT/);
  assert.match(text, /LIMITS — always/);
  const csv = pinsToCsv([updated]);
  assert.match(csv, /^url,title,via,first_pinned,last_checked,status,sentences,kept,removed,added,hash\n/);
  assert.match(csv, /https:\/\/www\.gov\.uk\/policy/);
});

test("bundled-record pinning is Tier 0 too (via bundle, no fetch)", async () => {
  const anna = hostileAnna();
  const r = await pinLocalText(
    anna,
    { label: "Exeter record", url: "https://civicord.pages.dev/constituencies/exeter/", text: "Exeter record text. Three sites." },
    1730000000000,
    "bundle",
  );
  assert.equal(r.ok, true);
  assert.equal(r.pin.via, "bundle");
  assert.equal((anna.calls.fetch ?? []).length, 0);
});

test("source: ask defaults to tap-first; AI is opt-in and Energy-labelled", () => {
  const app = readFileSync(join(here, "..", "bundle", "app.js"), "utf8");
  const html = readFileSync(join(here, "..", "bundle", "index.html"), "utf8");
  assert.match(app, /tap one \(no model call needed\)/);
  assert.match(html, /id="btn-ai-choose"[^>]*hidden/);
  assert.match(html, /Use AI to choose — uses Anna Energy/);
  assert.match(html, /Pin pasted text — no Energy/);
  assert.match(html, /Pin this record — no Energy/);
  assert.match(html, /Export dossier — no Energy/);
  assert.ok(!app.includes("watchBtn.hidden"), "watchlist door must never be hidden by host web.fetch absence");
  assert.match(html, /id="screen-browse"/);
  assert.match(html, /id="browse-search"/);
});
