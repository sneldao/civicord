// The review's no-match repro, locked in: a question with no record must
// never open a seat picker, and no unrelated seat may be presented as a
// match. Regression for Anna v0.3.2 (review round 1).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { noMatchInfo, routePayload, shortlist } from "../bundle/route.js";

const here = dirname(fileURLToPath(import.meta.url));
const index = JSON.parse(readFileSync(join(here, "..", "bundle", "data", "index.json"), "utf8"));
const QUERY = "What did the audit record for QA nonexistent constituency 9438?";

test("the review's synthetic query matches no seat", () => {
  assert.equal(shortlist(QUERY, index).length, 0);
});

test("the no-match state names the query and offers no seats", () => {
  const info = noMatchInfo(QUERY, index, "question");
  assert.equal(info.kind, "no-match");
  assert.equal(info.query, QUERY);
  assert.equal(info.seatCount, index.seats.length);
  assert.match(info.explain, /Nothing in it matches/);
  assert.match(info.explain, /no unrelated seat is offered as a match/i);
  assert.match(info.explain, /650 UK constituencies/);
});

test("no seat name appears in the no-match copy", () => {
  const info = noMatchInfo(QUERY, index, "question");
  const hits = index.seats
    .map((s) => s.name)
    .filter((name) => name && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(info.explain));
  assert.deepEqual(hits, []);
});

test("an entry payload naming an unknown seat is a no-match, not a picker", () => {
  const r = routePayload({ seat: "QA nonexistent constituency 9438" }, index);
  assert.equal(r.kind, "no-match");

  const unknownSlug = routePayload({ slug: "qa-nonexistent-9438" }, index);
  assert.equal(unknownSlug.kind, "no-match");
});

test("the payload no-match copy names the requested seat and its absence", () => {
  const info = noMatchInfo("QA nonexistent constituency 9438", index, "payload");
  assert.match(info.explain, /has no seat named/);
  assert.match(info.explain, /QA nonexistent constituency 9438/);
  assert.match(info.explain, /Nothing was guessed/);
});

test("real seats still route straight to their record", () => {
  const r = routePayload({ seat: "Gravesham" }, index);
  assert.equal(r.kind, "direct");
  assert.equal(r.slug, "gravesham");
});
