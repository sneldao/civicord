#!/usr/bin/env node
// Playwright-free smoke test against the built site (no browser needed):
// hits the critical routes and asserts markers exist in the HTML.
// Usage: node scripts/smoke.mjs [baseURL]   (default http://localhost:4321)
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] || "http://localhost:4321";
const here = path.dirname(fileURLToPath(import.meta.url));

// Pull one real candidate + constituency id from committed data so the smoke
// test exercises real routes, not hardcoded ones.
let sampleCandidate = "9";
let sampleSeat = "st-ives";
let releasePath = "/api/research/index.json";
let releaseArtifactPath = null;
try {
  const dataDir = path.resolve(here, "../src/data");
  const cands = JSON.parse(readFileSync(path.join(dataDir, "candidates.json"), "utf8"));
  const cons = JSON.parse(readFileSync(path.join(dataDir, "constituencies.json"), "utf8"));
  const cl = Array.isArray(cands) ? cands : cands.default ?? [];
  const sl = Array.isArray(cons) ? cons : cons.default ?? [];
  if (cl.length) sampleCandidate = cl[0].id;
  if (sl.length) sampleSeat = sl.find((s) => s.stats?.sites > 0)?.slug ?? sampleSeat;
  const release = JSON.parse(readFileSync(path.join(dataDir, "research-release.json"), "utf8"));
  if (release.canonicalManifestPath) releasePath = release.canonicalManifestPath;
  releaseArtifactPath = release.artifacts?.find((a) => a.id === "election-calendar")?.path ?? release.artifacts?.[0]?.path ?? null;
} catch {}

const checks = [
  ["/", 200, [
    "skip-link", "main", "walkback-lead", "exhibit-kicker", "Civicord",
    "q-hero", "door-suggest", "From the archive", "From candidate to MP",
    "Georgia Gould", "/candidates/41763#claims", "/candidates/41763#correction",
    "regions", "We document what changed",
  ]],
  ["/about", 200, ["record what was observed", "GitHub issue", "main", "Methodology"]],
  ["/candidates/41763", 200, ["claims", "claim-text", "correction-form", "evidence-pack", "Evidence pack"]],
  ["/candidates/55924", 200, ["Multiple electoral areas", "Electoral areas"]],
  ["/uk", 200, ["hexmap", "q-hero-top"]],
  ["/browse", 200, ["ledger-body", "pagination", "skip-link", "filterbar"]],
  ["/steward", 200, ["dg-died", "dg-parked", "dg-disappeared", "export-btn", "What we can\u2019t tell you", "following"]],
  ["/journalists", 200, ["leads-title", "Lines you can cite", "Stand behind your citation", "Not found on the homepage"]],
  ["/themes", 200, ["themes-title", "Absent later"]],
  ["/correct", 200, ["Correct a record", "A correction request is not an edit", "What not to use this for"]],
  ["/review", 200, ["Corrections and claims review", "Maintainer sign-in", "review-claims"]],
  ["/watch", 200, ["Evidence first", "Steward triage", "Public operational judgement, not evidence", "review-form", "activity-list"]],
  ["/candidates/3454", 200, ["claims", "claim-text", "Not found on the homepage", "correction-form"]],
  ["/candidates/5693/reply", 200, ["Reply if this is wrong", "File this reply on GitHub", "does not edit the record"]],
  ["/candidates/5693", 200, ["copy-citation", "evidence", "verification", "agent-view"]],
  ["/methodology", 200, ["Permanence", "What is verified", 'id="audit"', 'id="licensing"', "Election-window capture calendar", "main"]],
  ["/cohorts/gone", 200, ["masthead", "main"]],
  [`/candidates/${sampleCandidate}`, 200, ["verdict", "main"]],
  [`/constituencies/${sampleSeat}`, 200, ["verdict", "main", "What happened here"]],
  ["/api/summary.json", 200, null],
  [`/api/candidates/${sampleCandidate}.json`, 200, null],
  [`/api/constituencies/${sampleSeat}.json`, 200, null],
  [`/og/constituencies/${sampleSeat}.svg`, 200, null],
  ["/search-index.json", 200, null],
  ["/robots.txt", 200, ["Sitemap"]],
  ["/research", 200, ["Research releases", "Artifact core hash", "Coverage states", "civicord.research-release/v0"]],
  ["/kenya", 200, ["MookPay", "donation_details_published", "Paybill 400200"]],
  ["/feeds/changes.xml", 200, ["<rss", "/feeds/changes.xml", "campaign-web changes"]],
  ["/feeds/candidates/41763.xml", 200, ["<rss", "#claims", "not found"]],
  [`/feeds/seats/${sampleSeat}.xml`, 200, ["<rss", "/feeds/seats/"]],
  ["/api/election-calendar.json", 200, null],
  ["/api/research/index.json", 200, null],
  [releasePath, 200, null],
  ...(releaseArtifactPath ? [[releaseArtifactPath, 200, null]] : []),
  ["/llms.txt", 200, null],
  ["/openapi.yaml", 200, null],
];

let failed = 0;
for (const [route, expectStatus, markers] of checks) {
  try {
    const res = await fetch(base + route, { redirect: "manual" });
    const okStatus = res.status === expectStatus;
    let okMarkers = true;
    if (markers) {
      const body = await res.text();
      for (const m of markers) {
        if (!body.includes(m)) {
          okMarkers = false;
          console.error(`MISSING marker "${m}" on ${route}`);
        }
      }
    }
    if (okStatus && okMarkers) {
      console.log(`ok   ${route} (${res.status})`);
    } else {
      failed++;
      if (!okStatus) console.error(`FAIL ${route} — status ${res.status}, expected ${expectStatus}`);
    }
  } catch (err) {
    failed++;
    console.error(`FAIL ${route} — ${err.message}`);
  }
}

console.log(`smoke: ${checks.length - failed}/${checks.length} passed`);
process.exit(failed ? 1 : 0);
