#!/usr/bin/env node
// Idempotently import the immutable Morning Ledger evidence snapshot into the
// derived Convex operational index. The Convex rows are disposable downstream
// state; frontend/src/data/morning-ledger.json remains the canonical artifact.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");
const ledgerPath = path.join(frontend, "src/data/morning-ledger.json");
const manifestPath = path.join(frontend, "src/data/evidence-ops-manifest.json");
const batchSize = Number(process.env.CONVEX_IMPORT_BATCH_SIZE || 100);
const targetArgs = process.argv.includes("--prod") ? ["--prod"] : [];

const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (!Array.isArray(ledger.rows)) throw new Error("morning-ledger.json has no rows array");

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function hashRow(row) {
  return `sha256:${createHash("sha256").update(JSON.stringify(stable(row))).digest("hex")}`;
}

function nullableString(value) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function nullableNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nullableBoolean(value) {
  return typeof value === "boolean" ? value : null;
}

function eventRow(row) {
  const normalised = {
    rowKey: String(row.key),
    personId: String(row.personId),
    personName: String(row.name),
    party: nullableString(row.party),
    post: nullableString(row.post),
    url: String(row.url),
    finalUrl: nullableString(row.finalUrl),
    sourceHost: nullableString(row.sourceHost),
    currentHost: nullableString(row.currentHost),
    priorStatus: String(row.priorStatus),
    currentStatus: String(row.currentStatus),
    priorFinalUrl: nullableString(row.priorFinalUrl),
    priorRedirected: nullableBoolean(row.priorRedirected),
    currentRedirected: nullableBoolean(row.currentRedirected),
    priorNameFound: nullableBoolean(row.priorNameFound),
    currentNameFound: nullableBoolean(row.currentNameFound),
    transition: String(row.transition),
    reviewClass: String(row.reviewClass),
    score: Number(row.score),
    checkedAt: String(row.checkedAt),
    statusCode: nullableNumber(row.statusCode),
    charCount: nullableNumber(row.charCount),
    elapsedMs: nullableNumber(row.elapsedMs),
    error: nullableString(row.error),
    hostChanged: row.hostChanged === true,
    finalChanged: row.finalChanged === true,
    redirectChanged: row.redirectChanged === true,
    reasons: Array.isArray(row.reasons) ? row.reasons.map(String) : [],
  };
  return { ...normalised, rowHash: hashRow(normalised) };
}

const importRun = {
  importRunId: manifest.importRunId,
  sourceRunId: manifest.sourceRunId,
  artifactUri: manifest.artifactUri,
  artifactHash: manifest.artifactHash,
  artifactGeneratedAt: manifest.artifactGeneratedAt,
  importedAt: manifest.importedAt,
  rowCount: manifest.rowCount,
  changedRowCount: manifest.changedRowCount,
  importerVersion: manifest.importerVersion,
  canonical: manifest.canonical,
  note: manifest.note,
};

const localBin = path.join(frontend, "node_modules/.bin/convex");
const useLocal = existsSync(localBin);
const command = useLocal ? localBin : "npx";
const baseArgs = useLocal ? [] : ["convex@1.51.1"];

function convexRun(functionName, args) {
  const result = spawnSync(
    command,
    [...baseArgs, "run", functionName, JSON.stringify(args), ...targetArgs],
    {
      cwd: frontend,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`convex run ${functionName} failed (${result.status})\n${result.stderr}\n${result.stdout}`);
  }
  return result.stdout.trim();
}

function parseRunResult(output) {
  const start = output.indexOf("{");
  if (start === -1) throw new Error(`Convex run did not return a JSON object: ${output}`);
  return JSON.parse(output.slice(start));
}

console.log(`Import run: ${importRun.importRunId}`);
console.log(convexRun("evidenceOps:upsertImportRun", importRun));

const events = ledger.rows.map(eventRow);
let inserted = 0;
let skipped = 0;
let repaired = 0;
let conflicts = 0;
for (let start = 0; start < events.length; start += batchSize) {
  const batch = events.slice(start, start + batchSize);
  const output = convexRun("evidenceOps:importEvidenceEvents", {
    importRunId: importRun.importRunId,
    rows: batch,
  });
  const result = parseRunResult(output);
  inserted += result.inserted ?? 0;
  skipped += result.skipped ?? 0;
  repaired += result.repaired ?? 0;
  conflicts += result.conflicts?.length ?? 0;
  console.log(
    `batch ${start / batchSize + 1}: received=${result.received}; inserted=${result.inserted}; skipped=${result.skipped}; repaired=${result.repaired ?? 0}; conflicts=${result.conflicts?.length ?? 0}`,
  );
}
console.log(`Convex evidence import complete: ${events.length} rows sent; inserted=${inserted}; skipped=${skipped}; repaired=${repaired}; conflicts=${conflicts}`);
