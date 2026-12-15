#!/usr/bin/env node
// Build the backend-independent operational import manifest for the current
// Morning Ledger evidence snapshot. The manifest is intentionally small and
// deterministic: it identifies the immutable artifact, not the mutable review
// state that a future operational backend may store downstream.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const artifactPath = path.join(root, "src/data/morning-ledger.json");
const outputPath = path.join(root, "src/data/evidence-ops-manifest.json");

const artifactBytes = readFileSync(artifactPath);
const ledger = JSON.parse(artifactBytes.toString("utf8"));
const artifactHash = createHash("sha256").update(artifactBytes).digest("hex");
const importedAt = ledger.generatedAt;
const sourceRunId = ledger.source?.refresh;
if (!sourceRunId || !importedAt || !Array.isArray(ledger.rows)) {
  throw new Error("morning-ledger.json is missing source.refresh, generatedAt, or rows");
}

const manifest = {
  schema: "civicord.evidence-ops-manifest/v0",
  importRunId: `${sourceRunId}:${importedAt}`,
  sourceRunId,
  artifactUri: "frontend/src/data/morning-ledger.json",
  artifactHash: `sha256:${artifactHash}`,
  artifactGeneratedAt: importedAt,
  importedAt,
  rowCount: ledger.rows.length,
  changedRowCount: ledger.totals?.changedRows ?? ledger.rows.length,
  importerVersion: "evidence-ops-v0",
  canonical: false,
  note: "Derived operational import manifest. The hashed Morning Ledger artifact remains the canonical evidence snapshot; mutable review state must live downstream and append-only.",
};

writeFileSync(outputPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote evidence ops manifest for ${manifest.rowCount} rows → ${path.relative(process.cwd(), outputPath)}`);
