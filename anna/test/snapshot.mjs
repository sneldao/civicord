// Snapshot integrity — regenerating into a temp dir must produce identical
// bytes, and no prose field may leak an internal machine slug.
//
// The internal-slug list mirrors mcp/client-check.mjs (SLUGS) — the same rule
// the MCP contract test enforces on prose an assistant could read out.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const annaDir = join(here, "..");
const DATA = join(annaDir, "bundle", "data");

// Mirror of mcp/client-check.mjs SLUGS — keep in sync.
const SLUGS = ["still_attested", "repurposed_suspect", "claims_disappeared", "dns_error", "connection_error"];

const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8"));

test("regenerated snapshot is byte-identical", () => {
  const tmp = mkdtempSync(join(tmpdir(), "civicord-snapshot-"));
  execFileSync(process.execPath, ["--experimental-strip-types", join(annaDir, "scripts", "build-snapshot.mjs"), tmp]);
  assert.equal(readFileSync(join(tmp, "index.json"), "utf8"), readFileSync(join(DATA, "index.json"), "utf8"));
  const files = readdirSync(join(DATA, "seats"));
  for (const f of files) {
    assert.equal(
      readFileSync(join(tmp, "seats", f), "utf8"),
      readFileSync(join(DATA, "seats", f), "utf8"),
      f,
    );
  }
});

test("index carries audit date, standing line and real UK seats", () => {
  assert.ok(index.auditDate);
  assert.ok(index.standingLine.includes("public ledger"));
  assert.ok(index.seats.length >= 6);
  const withCandidates = index.seats.filter((s) => s.candidates?.length).flatMap((s) => s.candidates);
  assert.ok(withCandidates.length >= 12);
  assert.ok(index.seats.some((s) => s.name === "Gravesham"));
});

test("every seat file has speech and at least one limit; no internal slug in prose", () => {
  const files = readdirSync(join(DATA, "seats")).filter((f) => f.endsWith(".json"));
  assert.ok(files.length > 0);
  for (const f of files) {
    const doc = JSON.parse(readFileSync(join(DATA, "seats", f), "utf8"));
    assert.ok(typeof doc.speech === "string" && doc.speech.length > 0, f);
    assert.ok(Array.isArray(doc.limits) && doc.limits.length >= 1, f);
    const prose = [doc.speech, ...doc.limits, ...doc.perCandidate.map((c) => c.story)];
    for (const p of prose) {
      for (const slug of SLUGS) assert.ok(!p.includes(slug), `${f}: prose contains ${slug}`);
    }
    assert.ok(doc.record.includes("civicord"), f);
  }
});
