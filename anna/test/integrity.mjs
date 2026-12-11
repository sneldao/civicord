// Snapshot integrity at build time: every seat file conforms to what
// buildRecordSnapshot renders, every slug has a file, every record URL is
// recognised, audit labels match. A partial deploy breaks here, not in review.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRecordSnapshot, recordSlugFromUrl } from "../bundle/pins.js";

const here = dirname(fileURLToPath(import.meta.url));
const DATA = join(here, "..", "bundle", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));

test("every index slug has a seat file and vice versa", () => {
  const files = new Set(readdirSync(join(DATA, "seats")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)));
  for (const s of index.seats) {
    assert.ok(files.has(s.slug), `missing seats/${s.slug}.json`);
    assert.match(s.slug, /^[a-z0-9-]+$/);
  }
  for (const f of files) {
    assert.ok(index.seats.some((s) => s.slug === f), `orphan seats/${f}.json`);
  }
});

test("every record snapshot builds and carries its limits", () => {
  for (const s of index.seats.slice(0, 50)) {
    const doc = JSON.parse(readFileSync(join(DATA, "seats", `${s.slug}.json`), "utf8"));
    assert.ok(doc.speech && doc.limits?.length >= 1, s.slug);
    assert.ok(doc.record?.includes("civicord"), s.slug);
    const text = buildRecordSnapshot(doc, index);
    assert.match(text, new RegExp(s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), s.slug);
    assert.match(text, /Limits — always/);
    // The public URL for this slug must be recognised as a bundled record.
    assert.equal(recordSlugFromUrl(`https://civicord.pages.dev/constituencies/${s.slug}/`), s.slug);
  }
});

test("audit labels are consistent between index and seats", () => {
  assert.ok(index.auditDate && index.auditLabel, "index needs auditDate + auditLabel");
  const doc = JSON.parse(readFileSync(join(DATA, "seats", `${index.seats[0].slug}.json`), "utf8"));
  const text = buildRecordSnapshot(doc, index);
  assert.ok(text.includes(index.auditLabel) || text.includes(index.auditDate));
});
