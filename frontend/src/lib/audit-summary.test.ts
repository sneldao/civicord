import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditSummary, coverage } from "./audit-summary.ts";

const here = path.dirname(fileURLToPath(import.meta.url));

test("candidate-linked checks and distinct addresses are separate counts", () => {
  const shared = { url: "https://a.example", audit: { statusClass: "live", redirected: true } };
  const s = auditSummary([
    shared,
    { ...shared },
    { url: "https://b.example", audit: { statusClass: "http_error", redirected: true } },
    { url: "https://c.example", audit: { statusClass: "dns_error" } },
    { url: "https://d.example", audit: { statusClass: "connection_error" } },
    { url: "https://e.example", audit: { statusClass: "timeout" } },
    { url: "https://f.example" },
  ]);
  assert.equal(s.audited.length, 6);
  assert.equal(s.uniqueAudited, 5);
  assert.equal(s.live.length, 2);
  assert.equal(s.liveAndRedirected, 2);
  assert.equal(s.redirected.length, 3);
  assert.equal(s.gone.length, 2);
  assert.equal(s.uniqueGone, 2);
});

test("conflicting observations for a shared address fail loudly", () => {
  assert.throws(
    () =>
      auditSummary([
        { url: "https://x.example", audit: { statusClass: "live" } },
        { url: "https://x.example", audit: { statusClass: "dns_error" } },
      ]),
    /Conflicting audit outcomes/,
  );
  assert.throws(
    () =>
      auditSummary([
        { url: "https://x.example", audit: { statusClass: "live", redirected: true } },
        { url: "https://x.example", audit: { statusClass: "live", redirected: false } },
      ]),
    /Conflicting audit outcomes/,
  );
});

test("coverage counts seats with at least one linked site", () => {
  assert.deepEqual(coverage([]), { total: 0, represented: 0 });
  assert.deepEqual(
    coverage([{ stats: { sites: 0 } }, { stats: { sites: 3 } }, {}]),
    { total: 3, represented: 1 },
  );
});

test("committed September 2026 fixture totals", () => {
  const people = JSON.parse(readFileSync(path.join(here, "../data/candidates.json"), "utf8"));
  const sites = people.flatMap((p: any) => p.websites ?? []);
  const s = auditSummary(sites);
  assert.equal(s.audited.length, 2375);
  assert.equal(s.uniqueAudited, 2136);
  assert.equal(s.live.length, 1513);
  assert.equal(s.liveAndRedirected, 515);
  assert.equal(s.redirected.length, 659);
  assert.equal(s.gone.length, 441);
  assert.equal(s.uniqueGone, 437);

  const seats = JSON.parse(readFileSync(path.join(here, "../data/constituencies.json"), "utf8"));
  const cov = coverage(seats);
  assert.equal(cov.total, 650);
  assert.equal(cov.represented, 633);
});
