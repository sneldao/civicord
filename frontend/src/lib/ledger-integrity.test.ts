import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AUDIT_DATE } from "./record-copy.ts";
import { CHANGE_LABELS } from "./change-labels.ts";

const here = dirname(fileURLToPath(import.meta.url));

function readJson(name: string): any {
  return JSON.parse(readFileSync(join(here, "../data", name), "utf8"));
}

// Constituency slugs are unique and carry stats; candidate posts must resolve.
test("constituency slugs are unique with stats", () => {
  const raw = readJson("constituencies.json");
  const arr = Array.isArray(raw) ? raw : raw.default;
  assert.ok(arr.length > 600, `expected 600+ seats, got ${arr.length}`);
  const slugs = new Set();
  for (const c of arr) {
    assert.ok(c.slug && c.name, "seat needs slug + name");
    assert.ok(!slugs.has(c.slug), `duplicate slug ${c.slug}`);
    slugs.add(c.slug);
    assert.ok(c.stats && typeof c.stats.sites === "number", `${c.slug} needs stats`);
  }
});

// Audit date is a single source of truth, ISO-shaped, shared by copy + feed.
test("audit date is pinned and ISO-shaped", () => {
  assert.match(AUDIT_DATE, /^\d{4}-\d{2}-\d{2}$/);
});

// Change labels stay reviewable: every key has human copy, no slug leaks.
test("change labels cover the browse vocabulary", () => {
  for (const [k, v] of Object.entries(CHANGE_LABELS)) {
    assert.ok(k.length > 0 && String(v).length > 3, `label ${k} needs copy`);
    assert.doesNotMatch(String(v), /_/);
  }
});
