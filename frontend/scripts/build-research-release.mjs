#!/usr/bin/env node
// Build a deterministic, versioned research-release manifest over the exact
// committed JSON artifacts the static site exposes. The manifest never hashes
// itself; release identity is derived from the artifact hashes it publishes.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const dataDir = path.join(root, "src/data");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const read = (file) => readFileSync(path.join(dataDir, file));
const json = (file) => JSON.parse(read(file).toString("utf8"));

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function statusCounts(candidates) {
  const counts = {};
  for (const person of candidates) {
    for (const site of person.websites ?? []) {
      const key = site.audit?.statusClass ?? "not_attempted";
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}

const candidates = json("candidates.json");
const claimDiffs = json("claim_diffs.json");
const contentDiffs = json("content_diffs.json");
const refresh = json("evidence-refresh-20261215.json");
const ledger = json("morning-ledger.json");
const kenyaSeed = json("kenya-seed.json");
const kenyaCaptures = json("kenya-captures.json");
const electionCalendar = json("election-calendar.json");

const ccBy = "CC BY — derived Civicord data; credit Civicord and the named upstream sources";
const campaignLabCcBy = "CC BY — Campaign Lab April 2025 extracted text/metadata reused with credit; Civicord derived data CC BY";

const artifactSpecs = [
  {
    id: "candidates",
    file: "candidates.json",
    title: "UK candidate website records",
    schema: "civicord.candidates/v1",
    role: "candidate-centred roster, audit states, short source excerpts and registry fields",
    license: campaignLabCcBy,
    coverage: {
      people: candidates.length,
      websites: candidates.reduce((n, person) => n + (person.websites?.length ?? 0), 0),
      auditStatusCounts: statusCounts(candidates),
      note: "Website-bearing records from the Campaign Lab scrape. This is not a denominator for candidates who never had an identified site.",
    },
  },
  {
    id: "claim-diffs",
    file: "claim_diffs.json",
    title: "Sentence-level before/after comparisons",
    schema: "claimdiff-v1",
    role: "April site-wide sentences not found on later homepage fetches, plus later homepage-only sentences",
    license: campaignLabCcBy,
    coverage: {
      comparedPeople: Object.keys(claimDiffs.byPerson ?? {}).length,
      note: "Comparisons exist only where both inputs were usable. Absence of a row is not evidence that nothing changed.",
    },
  },
  {
    id: "content-diffs",
    file: "content_diffs.json",
    title: "Wayback content-comparison classes",
    schema: "civicord.content-diff/v1",
    role: "significance and coverage labels for a scored sample, with compared capture references",
    license: ccBy,
    coverage: {
      comparedPeople: Object.keys(contentDiffs.byPerson ?? {}).length,
      note: "A sampled comparison layer, not corpus-wide coverage.",
    },
  },
  {
    id: "evidence-refresh-20261215",
    file: "evidence-refresh-20261215.json",
    title: "December 2026 operational refresh",
    schema: "civicord.evidence-refresh/v1",
    role: "distributed operational fetch results and before/after fetch-state comparison",
    license: ccBy,
    coverage: refresh.totals ?? {},
  },
  {
    id: "morning-ledger",
    file: "morning-ledger.json",
    title: "Morning Ledger operational evidence rows",
    schema: "civicord.morning-ledger/v1",
    role: "changed operational evidence rows, scores, classes and provenance for triage",
    license: ccBy,
    coverage: ledger.totals ?? {},
  },
  {
    id: "kenya-register",
    file: "kenya-seed.json",
    title: "Kenya 2027 confirmed-address register",
    schema: "civicord.kenya-register/v0",
    role: "declared aspirants, confirmed campaign addresses, provenance and payment metadata where evidenced",
    license: ccBy,
    coverage: {
      aspirants: kenyaSeed.aspirants?.length ?? 0,
      confirmedSites: (kenyaSeed.aspirants ?? []).reduce((n, person) => n + (person.sites?.length ?? 0), 0),
      note: "Declared aspirants from the named roster source, not an IEBC candidate list.",
    },
  },
  {
    id: "kenya-captures",
    file: "kenya-captures.json",
    title: "Kenya homepage capture hashes",
    schema: "civicord.kenya-captures/v0",
    role: "dated fetch status and SHA-256 capture evidence without publishing raw pages",
    license: ccBy,
    coverage: {
      runs: kenyaCaptures.runs?.length ?? 0,
      sites: (kenyaCaptures.runs ?? []).at(-1)?.sites?.length ?? 0,
    },
  },
  {
    id: "election-calendar",
    file: "election-calendar.json",
    title: "Election-window capture calendar",
    schema: "civicord.election-calendar/v0",
    role: "planned capture windows and operational rationale around election events",
    license: ccBy,
    coverage: {
      elections: electionCalendar.events?.length ?? 0,
      captures: (electionCalendar.events ?? []).reduce((n, event) => n + (event.captures?.length ?? 0), 0),
    },
  },
];

const artifacts = artifactSpecs.map((spec) => {
  const bytes = read(spec.file);
  return {
    id: spec.id,
    title: spec.title,
    path: `/api/research/${spec.id}.json`,
    schema: spec.schema,
    role: spec.role,
    license: spec.license,
    sha256: `sha256:${sha256(bytes)}`,
    bytes: bytes.byteLength,
    coverage: spec.coverage,
  };
});

const releaseCoreHash = sha256(Buffer.from(JSON.stringify(stable(artifacts.map(({ id, schema, sha256: hash, bytes }) => ({ id, schema, sha256: hash, bytes }))))));
const releaseId = `public-evidence-2026-12-31-${releaseCoreHash.slice(0, 12)}`;
for (const artifact of artifacts) {
  artifact.path = `/api/research/releases/${releaseId}/${artifact.id}.json`;
  artifact.currentPath = `/api/research/${artifact.id}.json`;
}

const manifest = {
  schema: "civicord.research-release/v0",
  releaseId,
  title: "Civicord public evidence release — UK 2024 cohort and Kenya 2027 register",
  releaseDate: "2026-12-31",
  canonicalManifestPath: `/api/research/releases/${releaseId}.json`,
  artifactCoreHash: `sha256:${releaseCoreHash}`,
  immutable: true,
  citation: `Civicord public evidence release ${releaseId}. Use the artifact hashes and schema versions in the manifest to cite exact inputs.`,
  coverageStates: [
    "responding",
    "redirected",
    "unreachable",
    "http_error",
    "blocked_or_inconclusive",
    "not_attempted",
    "no_site_identified",
    "partial_capture",
    "capture_hash_only",
    "no_comparison_available",
    "not_in_roster_scope"
  ],
  coverageNotes: [
    "The UK candidates artifact covers website-bearing records in the Campaign Lab scrape, not all candidates and not candidates with no identified site.",
    "A missing comparison row means no published comparison evidence, not proof that wording survived.",
    "A failed or blocked fetch is a different coverage state from a captured HTTP not-found response.",
    "Kenya covers declared presidential aspirants in the named roster source, not the final IEBC candidate list.",
    "Fetch observations are dated evidence, not live truth and not proof of intent."
  ],
  artifacts,
};

writeFileSync(path.join(dataDir, "research-release.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote research release ${releaseId} with ${artifacts.length} artifacts`);
