// Builds the bounded dataset behind /morning and the serverless evidence API.
// The raw Archil refresh is local pipeline evidence and intentionally not
// committed; the generated JSON/JS artifacts are the deployable snapshot.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify, ERROR_BEFORE, extractRefreshTransitions, FAILURE, reasons } from "./refresh-record-lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const frontend = path.resolve(here, "..");
const refreshPath = path.join(
  root,
  "data/out/archil_refresh_full20261215T0416Z/evidence-refresh.jsonl",
);
const dataOut = path.join(frontend, "src/data/morning-ledger.json");
const fnOutDir = path.join(frontend, "netlify/functions/generated");
const fnOut = path.join(fnOutDir, "morning-data.mjs");
const sqlOutDir = path.join(frontend, "netlify/database/migrations");
const sqlOut = path.join(sqlOutDir, "20261215000100_morning_ledger.sql");

function sqlString(value) {
  if (value === null || value === undefined || value === "") return "NULL";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function sqlBool(value) {
  if (value === true) return "TRUE";
  if (value === false) return "FALSE";
  return "NULL";
}

function scoreRow({ priorStatus, currentStatus, hostChanged, finalChanged, redirectChanged, priorName, currentName }) {
  let score = 8;
  if (priorStatus === "live" && FAILURE.has(currentStatus)) score += 44;
  if (ERROR_BEFORE.has(priorStatus) && currentStatus === "live") score += 28;
  if (hostChanged) score += 46;
  else if (finalChanged) score += 18;
  if (redirectChanged) score += 9;
  if (priorName === true && currentName === false) score += 34;
  else if (priorName !== currentName && currentName !== null) score += 10;
  if (currentStatus === "robot_denied") score -= 10;
  return Math.max(1, score);
}

if (!existsSync(refreshPath)) {
  if (existsSync(dataOut) && existsSync(fnOut)) {
    console.log("Archil refresh JSONL absent — keeping committed morning-ledger snapshot");
    process.exit(0);
  }
  console.error(`Missing ${refreshPath} and no generated morning-ledger snapshot exists.`);
  process.exit(1);
}

const candidates = JSON.parse(readFileSync(path.join(frontend, "src/data/candidates.json"), "utf8"));
const metaByPersonUrl = new Map();
const metaByPerson = new Map();
for (const person of candidates) {
  for (const site of person.websites ?? []) {
    const meta = {
      party: site.parties?.[0] ?? null,
      post: site.posts?.[0] ?? null,
      elections: site.elections ?? [],
    };
    metaByPersonUrl.set(`${person.id}\n${site.url}`, meta);
    if (!metaByPerson.has(person.id)) metaByPerson.set(person.id, meta);
  }
}

const refresh = extractRefreshTransitions(refreshPath);
const rows = [];
const classCounts = {};

for (const signal of refresh.transitions) {
  if (!signal.changed) continue;
  const meta = metaByPersonUrl.get(`${signal.personId}\n${signal.url}`) ?? metaByPerson.get(signal.personId) ?? {};
  const basis = {
    priorStatus: signal.priorStatus,
    currentStatus: signal.currentStatus,
    hostChanged: signal.hostChanged,
    finalChanged: signal.finalChanged,
    redirectChanged: signal.redirectChanged,
    priorName: signal.priorNameFound,
    currentName: signal.currentNameFound,
  };
  const reviewClass = classify({ ...basis, nameFlip: signal.nameFlip });
  classCounts[reviewClass] = (classCounts[reviewClass] || 0) + 1;
  const row = {
    key: `${signal.personId}:${signal.urlSha256?.slice(0, 12) ?? rows.length}`,
    personId: signal.personId,
    name: signal.personName,
    party: meta.party ?? null,
    post: meta.post ?? null,
    url: signal.url,
    sourceHost: signal.sourceHost,
    finalUrl: signal.finalUrl,
    currentHost: signal.currentHost,
    priorStatus: signal.priorStatus,
    currentStatus: signal.currentStatus,
    priorFinalUrl: signal.priorFinalUrl,
    priorRedirected: signal.priorRedirected,
    currentRedirected: signal.currentRedirected,
    priorNameFound: signal.priorNameFound,
    currentNameFound: signal.currentNameFound,
    transition: signal.transition,
    reviewClass,
    score: scoreRow(basis),
    checkedAt: signal.checkedAt,
    statusCode: signal.statusCode,
    charCount: signal.charCount,
    elapsedMs: signal.elapsedMs,
    error: signal.error,
    hostChanged: signal.hostChanged,
    finalChanged: signal.finalChanged,
    redirectChanged: signal.redirectChanged,
  };
  row.reasons = reasons(row);
  rows.push(row);
}

rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

let generatedAt = "2026-12-15T00:00:00.000Z";
try {
  const summary = JSON.parse(readFileSync(path.join(path.dirname(refreshPath), "summary.json"), "utf8"));
  if (typeof summary.completed_at === "string" && summary.completed_at) generatedAt = summary.completed_at;
} catch {}

const payload = {
  generatedAt,
  source: {
    refresh: "archil_refresh_full20261215T0416Z",
    protocol: "recrawl-v1",
    checkedAt: "2026-12-15",
    caveat: "Operational fetch evidence only; not proof of intent, permanence, removal, or wrongdoing.",
  },
  totals: {
    uniqueUrls: refresh.uniqueUrls,
    subjectRows: refresh.subjectRows,
    changedRows: rows.length,
    statusCounts: refresh.statusCounts,
    transitionCounts: refresh.transitionCounts,
    classCounts,
  },
  rows,
};

mkdirSync(path.dirname(dataOut), { recursive: true });
writeFileSync(dataOut, `${JSON.stringify(payload)}\n`);
mkdirSync(fnOutDir, { recursive: true });
writeFileSync(fnOut, `// Generated by scripts/build-morning-ledger.mjs. Do not edit by hand.\nexport default ${JSON.stringify(payload)};\n`);

const values = rows.map((row) => `(${[
  sqlString(row.key),
  sqlString(row.personId),
  sqlString(row.name),
  sqlString(row.party),
  sqlString(row.post),
  sqlString(row.url),
  sqlString(row.sourceHost),
  sqlString(row.finalUrl),
  sqlString(row.currentHost),
  sqlString(row.priorStatus),
  sqlString(row.currentStatus),
  sqlString(row.priorFinalUrl),
  sqlBool(row.priorRedirected),
  sqlBool(row.currentRedirected),
  sqlBool(row.priorNameFound),
  sqlBool(row.currentNameFound),
  sqlString(row.transition),
  sqlString(row.reviewClass),
  row.score,
  sqlString(row.checkedAt),
  row.statusCode ?? "NULL",
  row.charCount ?? 0,
  row.elapsedMs ?? "NULL",
  sqlString(row.error),
  row.hostChanged ? "TRUE" : "FALSE",
  row.finalChanged ? "TRUE" : "FALSE",
  row.redirectChanged ? "TRUE" : "FALSE",
  sqlString(row.reasons.join("; ")),
].join(",")})`).join(",\n");

mkdirSync(sqlOutDir, { recursive: true });
writeFileSync(sqlOut, `-- Generated by scripts/build-morning-ledger.mjs. Do not edit by hand.
CREATE TABLE IF NOT EXISTS morning_rows (
  row_key TEXT PRIMARY KEY,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  party TEXT,
  post TEXT,
  url TEXT NOT NULL,
  source_host TEXT,
  final_url TEXT,
  current_host TEXT,
  prior_status TEXT,
  current_status TEXT,
  prior_final_url TEXT,
  prior_redirected BOOLEAN,
  current_redirected BOOLEAN,
  prior_name_found BOOLEAN,
  current_name_found BOOLEAN,
  transition TEXT,
  review_class TEXT,
  score INTEGER NOT NULL,
  checked_at TEXT,
  status_code INTEGER,
  char_count INTEGER,
  elapsed_ms INTEGER,
  error TEXT,
  host_changed BOOLEAN,
  final_changed BOOLEAN,
  redirect_changed BOOLEAN,
  reasons TEXT
);

CREATE INDEX IF NOT EXISTS morning_rows_score_idx ON morning_rows (score DESC);
CREATE INDEX IF NOT EXISTS morning_rows_class_idx ON morning_rows (review_class);

CREATE TABLE IF NOT EXISTS morning_briefs (
  row_key TEXT PRIMARY KEY REFERENCES morning_rows(row_key),
  brief JSONB NOT NULL,
  validation JSONB NOT NULL,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO morning_rows (
  row_key, person_id, person_name, party, post, url, source_host, final_url,
  current_host, prior_status, current_status, prior_final_url, prior_redirected,
  current_redirected, prior_name_found, current_name_found, transition,
  review_class, score, checked_at, status_code, char_count, elapsed_ms, error,
  host_changed, final_changed, redirect_changed, reasons
) VALUES
${values}
ON CONFLICT (row_key) DO UPDATE SET
  person_name = EXCLUDED.person_name,
  party = EXCLUDED.party,
  post = EXCLUDED.post,
  final_url = EXCLUDED.final_url,
  current_host = EXCLUDED.current_host,
  current_status = EXCLUDED.current_status,
  transition = EXCLUDED.transition,
  review_class = EXCLUDED.review_class,
  score = EXCLUDED.score,
  checked_at = EXCLUDED.checked_at,
  status_code = EXCLUDED.status_code,
  char_count = EXCLUDED.char_count,
  elapsed_ms = EXCLUDED.elapsed_ms,
  error = EXCLUDED.error,
  host_changed = EXCLUDED.host_changed,
  final_changed = EXCLUDED.final_changed,
  redirect_changed = EXCLUDED.redirect_changed,
  reasons = EXCLUDED.reasons;
`);

console.log(`Wrote ${rows.length} changed rows (${refresh.uniqueUrls} unique URLs, ${refresh.subjectRows} subject rows)`);
console.log(`Artifacts: ${path.relative(frontend, dataOut)}, ${path.relative(frontend, fnOut)}, ${path.relative(frontend, sqlOut)}`);
