// Builds the compact December 2026 operational-refresh snapshot used by the
// core Civicord UI. The raw Archil evidence JSONL is pipeline evidence and is
// not committed; the generated snapshot is the inspectable frontend artifact.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");
const root = path.resolve(frontend, "..");
const refreshPath = path.join(root, "data/out/archil_refresh_full20261215T0416Z/evidence-refresh.jsonl");
const candidatesPath = path.join(frontend, "src/data/candidates.json");
const outPath = path.join(frontend, "src/data/evidence-refresh-20261215.json");

if (!existsSync(refreshPath)) {
  if (existsSync(outPath)) {
    console.log("Archil refresh JSONL absent — keeping committed evidence-refresh snapshot");
    process.exit(0);
  }
  console.error(`Missing ${refreshPath} and no generated evidence-refresh snapshot exists.`);
  process.exit(1);
}

const FAILURE = new Set(["http_error", "dns_error", "connection_error", "timeout"]);
const ERROR_BEFORE = new Set(["http_error", "dns_error", "connection_error", "timeout", "robot_denied", "other_error"]);

const hostname = (value) => {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const boolish = (value) => {
  if (value === true || value === false) return value;
  if (value === "True") return true;
  if (value === "False") return false;
  return null;
};
const clean = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);
const classify = ({ priorStatus, currentStatus, hostChanged, finalChanged, redirectChanged, nameFlip }) => {
  if (hostChanged && currentStatus === "live") return "domain-signal";
  if (priorStatus === "live" && FAILURE.has(currentStatus)) return "newly-unreachable";
  if (ERROR_BEFORE.has(priorStatus) && currentStatus === "live") return "restored-or-repointed";
  if (currentStatus === "robot_denied") return "access-blocked";
  if (nameFlip) return "attestation-shift";
  if (hostChanged || finalChanged || redirectChanged) return "redirect-shift";
  return "status-shift";
};
const reasons = (row) => {
  const out = [];
  if (row.priorStatus !== row.currentStatus) out.push(`status ${row.priorStatus || "unknown"} → ${row.currentStatus || "unknown"}`);
  if (row.hostChanged) out.push(`host ${row.sourceHost || "unknown"} → ${row.currentHost || "unresolved"}`);
  else if (row.finalChanged) out.push("final URL changed");
  if (row.redirectChanged) out.push("redirect state changed");
  if (row.priorNameFound === true && row.currentNameFound === false) out.push("candidate name no longer found");
  else if (row.priorNameFound !== row.currentNameFound && row.currentNameFound !== null) out.push("name-attestation state changed");
  return out;
};

const statusCounts = {};
const transitionCounts = {};
const classCounts = {};
const byPerson = {};
let uniqueUrls = 0;
let subjectRows = 0;

for (const line of readFileSync(refreshPath, "utf8").split("\n")) {
  if (!line.trim()) continue;
  uniqueUrls += 1;
  const rec = JSON.parse(line);
  const currentStatus = rec.status_class || "other_error";
  statusCounts[currentStatus] = (statusCounts[currentStatus] || 0) + 1;
  const sourceHost = hostname(rec.url);
  const currentHost = hostname(rec.final_url || "");

  const subjectNameChecks = new Map(
    (rec.subject_name_checks ?? []).map((check) => [String(check.person_id ?? ""), check.name_found]),
  );
  for (const subject of rec.subjects ?? []) {
    subjectRows += 1;
    const personId = String(subject.person_id ?? "");
    const prior = subject.prior ?? {};
    const priorStatus = prior.status_class || "unaudited";
    const transition = `${priorStatus} -> ${currentStatus}`;
    transitionCounts[transition] = (transitionCounts[transition] || 0) + 1;

    const priorFinal = clean(prior.final_url);
    const currentFinal = clean(rec.final_url);
    const priorRedirected = boolish(prior.redirected);
    const currentRedirected = boolish(rec.redirected);
    const priorNameFound = typeof prior.name_found === "boolean" ? prior.name_found : boolish(prior.name_found);
    const checkedName = subjectNameChecks.get(personId);
    const currentNameFound = checkedName !== undefined
      ? boolish(checkedName)
      : rec.name_found === "" ? null : boolish(rec.name_found);
    const finalChanged = (priorFinal || "") !== (currentFinal || "");
    const redirectChanged = priorRedirected !== null && currentRedirected !== null && priorRedirected !== currentRedirected;
    const hostChanged = Boolean(currentFinal && sourceHost && currentHost && sourceHost !== currentHost);
    const nameFlip = priorNameFound !== null && currentNameFound !== null && priorNameFound !== currentNameFound;
    // Name-only deltas are supporting evidence, not independent change rows;
    // this boundary preserves the published 598-row full-run count.
    const changed = priorStatus !== currentStatus || finalChanged || redirectChanged;
    if (!changed) continue;

    const row = {
      url: rec.url,
      priorStatus,
      currentStatus,
      priorFinalUrl: priorFinal,
      finalUrl: currentFinal,
      currentHost: currentHost || null,
      priorRedirected,
      currentRedirected,
      priorNameFound,
      currentNameFound,
      transition,
      reviewClass: classify({ priorStatus, currentStatus, hostChanged, finalChanged, redirectChanged, nameFlip }),
      checkedAt: rec.checked_at ?? null,
      statusCode: rec.status_code === "" ? null : Number(rec.status_code) || null,
      error: clean(rec.error),
      hostChanged,
      finalChanged,
      redirectChanged,
    };
    row.reasons = reasons({ ...row, sourceHost });
    classCounts[row.reviewClass] = (classCounts[row.reviewClass] || 0) + 1;
    byPerson[personId] = row;
  }
}

const candidates = JSON.parse(readFileSync(candidatesPath, "utf8"));
const unchangedPersonIds = candidates.map((person) => String(person.id)).filter((id) => !byPerson[id]);
const sortedByPerson = Object.fromEntries(
  Object.entries(byPerson).sort(([a], [b]) => Number(a) - Number(b)),
);
const payload = {
  source: {
    refresh: "archil_refresh_full20261215T0416Z",
    protocol: "recrawl-v1",
    checkedAt: "2026-12-15",
    caveat: "Operational fetch evidence only; not proof of intent, permanence, removal, or wrongdoing.",
  },
  totals: {
    uniqueUrls,
    subjectRows,
    changedRows: Object.keys(byPerson).length,
    statusCounts,
    classCounts,
    transitionCounts,
  },
  byPerson: sortedByPerson,
  unchangedPersonIds,
};

writeFileSync(outPath, `${JSON.stringify(payload)}\n`);
console.log(`Wrote ${Object.keys(byPerson).length} changed rows and ${unchangedPersonIds.length} unchanged ids → ${path.relative(root, outPath)}`);
