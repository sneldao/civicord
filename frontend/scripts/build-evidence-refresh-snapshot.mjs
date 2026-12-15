// Builds the compact December 2026 operational-refresh snapshot used by the
// core Civicord UI. The raw Archil evidence JSONL is pipeline evidence and is
// not committed; the generated snapshot is the inspectable frontend artifact.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify, extractRefreshTransitions, reasons } from "./refresh-record-lib.mjs";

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

const refresh = extractRefreshTransitions(refreshPath);
const classCounts = {};
const byPerson = {};

for (const signal of refresh.transitions) {
  if (!signal.changed) continue;
  const reviewClass = classify({
    priorStatus: signal.priorStatus,
    currentStatus: signal.currentStatus,
    hostChanged: signal.hostChanged,
    finalChanged: signal.finalChanged,
    redirectChanged: signal.redirectChanged,
    nameFlip: signal.nameFlip,
  });
  const row = {
    url: signal.url,
    priorStatus: signal.priorStatus,
    currentStatus: signal.currentStatus,
    priorFinalUrl: signal.priorFinalUrl,
    finalUrl: signal.finalUrl,
    currentHost: signal.currentHost,
    priorRedirected: signal.priorRedirected,
    currentRedirected: signal.currentRedirected,
    priorNameFound: signal.priorNameFound,
    currentNameFound: signal.currentNameFound,
    transition: signal.transition,
    reviewClass,
    checkedAt: signal.checkedAt,
    statusCode: signal.statusCode,
    error: signal.error,
    hostChanged: signal.hostChanged,
    finalChanged: signal.finalChanged,
    redirectChanged: signal.redirectChanged,
  };
  row.reasons = reasons({ ...row, sourceHost: signal.sourceHost });
  classCounts[row.reviewClass] = (classCounts[row.reviewClass] || 0) + 1;
  byPerson[signal.personId] = row;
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
    uniqueUrls: refresh.uniqueUrls,
    subjectRows: refresh.subjectRows,
    changedRows: Object.keys(byPerson).length,
    statusCounts: refresh.statusCounts,
    classCounts,
    transitionCounts: refresh.transitionCounts,
  },
  byPerson: sortedByPerson,
  unchangedPersonIds,
};

writeFileSync(outPath, `${JSON.stringify(payload)}\n`);
console.log(`Wrote ${Object.keys(byPerson).length} changed rows and ${unchangedPersonIds.length} unchanged ids → ${path.relative(root, outPath)}`);
