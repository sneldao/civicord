// render.js — every output string comes from the snapshot; the route object
// cannot inject text.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { renderAnswer, answerAsText, HEADER } from "../bundle/render.js";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = join(here, "..", "bundle", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));
const seat = JSON.parse(readFileSync(join(DATA, "seats", "gravesham.json"), "utf8"));

test("header and audit label are fixed; limits always render", () => {
  const b = renderAnswer(seat, { candidates: [], focus: "overview" }, index);
  assert.equal(b.header, HEADER);
  assert.equal(b.routeLabel, `${seat.seat.name}, ${seat.seat.region}`);
  assert.ok(b.auditLabel.includes(index.auditDate));
  assert.ok(b.limits.length >= 1);
  assert.ok(b.limits.some((l) => l.includes("not a finding")));
  assert.ok(b.record.includes("civicord"));
});

test("status focus lists every per-candidate line; picks only the chosen", () => {
  const all = renderAnswer(seat, { candidates: [], focus: "status" }, index);
  assert.equal(all.about.length, seat.perCandidate.length);
  const one = renderAnswer(seat, { candidates: [0], focus: "overview" }, index);
  assert.equal(one.about.length, 1);
  assert.ok(one.about[0].includes(seat.perCandidate[0].name));
});

test("a route object with extra model strings cannot inject output", () => {
  const poisoned = {
    candidates: [0],
    focus: "overview",
    headline: "MODEL SAID THIS",
    note: "arbitrary model text",
    speech: "fabricated speech",
  };
  const b = renderAnswer(seat, poisoned, index);
  const text = answerAsText(b) + JSON.stringify(b);
  assert.ok(!text.includes("MODEL SAID THIS"));
  assert.ok(!text.includes("arbitrary model text"));
  assert.ok(!text.includes("fabricated speech"));
  assert.equal(b.speech, seat.speech);
});

test("copy-as-text uses the same deterministic render", () => {
  const b = renderAnswer(seat, { candidates: [1], focus: "status" }, index);
  const t = answerAsText(b);
  assert.ok(t.includes(HEADER));
  assert.ok(t.includes("LIMITS"));
  assert.ok(t.includes(b.record));
});

test("the words block is the snapshot's leadLine, verbatim, and nothing else", () => {
  const withLead = JSON.parse(readFileSync(join(DATA, "seats", "barking.json"), "utf8"));
  // find a seat that actually has a leadLine for a meaningful check
  const seatWithLead = [withLead, seat].find((s) => s.leadLine);
  if (seatWithLead) {
    const b = renderAnswer(seatWithLead, { candidates: [], focus: "words" }, index);
    assert.deepEqual(b.words, [seatWithLead.leadLine]);
    assert.ok(!b.words[0].includes("recorded sentence"));
  }
  assert.ok(!("suggested" in renderAnswer(seat, { candidates: [], focus: "words" }, index)));
  assert.ok(!answerAsText(renderAnswer(seat, { candidates: [], focus: "overview" }, index)).includes("Suggested question"));
});
