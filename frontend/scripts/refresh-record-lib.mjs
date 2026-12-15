// Shared normalization for the December 2026 Archil operational refresh.
// Core UI and Morning Ledger artifacts must derive from the same per-subject
// transition semantics, especially repaired subject-level name checks.
import { readFileSync } from "node:fs";

export const FAILURE = new Set(["http_error", "dns_error", "connection_error", "timeout"]);
export const ERROR_BEFORE = new Set(["http_error", "dns_error", "connection_error", "timeout", "robot_denied", "other_error"]);

export function hostname(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function boolish(value) {
  if (value === true || value === false) return value;
  if (value === "True") return true;
  if (value === "False") return false;
  return null;
}

export function clean(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function classify({ priorStatus, currentStatus, hostChanged, finalChanged, redirectChanged, nameFlip }) {
  if (hostChanged && currentStatus === "live") return "domain-signal";
  if (priorStatus === "live" && FAILURE.has(currentStatus)) return "newly-unreachable";
  if (ERROR_BEFORE.has(priorStatus) && currentStatus === "live") return "restored-or-repointed";
  if (currentStatus === "robot_denied") return "access-blocked";
  if (nameFlip) return "attestation-shift";
  if (hostChanged || finalChanged || redirectChanged) return "redirect-shift";
  return "status-shift";
}

export function reasons(row) {
  const out = [];
  if (row.priorStatus !== row.currentStatus) out.push(`status ${row.priorStatus || "unknown"} → ${row.currentStatus || "unknown"}`);
  if (row.hostChanged) out.push(`host ${row.sourceHost || "unknown"} → ${row.currentHost || "unresolved"}`);
  else if (row.finalChanged) out.push("final URL changed");
  if (row.redirectChanged) out.push("redirect state changed");
  if (row.priorNameFound === true && row.currentNameFound === false) out.push("candidate name no longer found");
  else if (row.priorNameFound !== row.currentNameFound && row.currentNameFound !== null) out.push("name-attestation state changed");
  return out;
}

export function extractRefreshTransitions(refreshPath) {
  const result = {
    uniqueUrls: 0,
    subjectRows: 0,
    statusCounts: {},
    transitionCounts: {},
    transitions: [],
  };

  for (const line of readFileSync(refreshPath, "utf8").split("\n")) {
    if (!line.trim()) continue;
    result.uniqueUrls += 1;
    const rec = JSON.parse(line);
    const currentStatus = rec.status_class || "other_error";
    result.statusCounts[currentStatus] = (result.statusCounts[currentStatus] || 0) + 1;
    const sourceHost = hostname(rec.url);
    const currentHost = hostname(rec.final_url || "");
    const subjectNameChecks = new Map(
      (rec.subject_name_checks ?? []).map((check) => [String(check.person_id ?? ""), check.name_found]),
    );

    for (const subject of rec.subjects ?? []) {
      result.subjectRows += 1;
      const personId = String(subject.person_id ?? "");
      const prior = subject.prior ?? {};
      const priorStatus = prior.status_class || "unaudited";
      const transition = `${priorStatus} -> ${currentStatus}`;
      result.transitionCounts[transition] = (result.transitionCounts[transition] || 0) + 1;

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
      // Name-attestation shifts are supporting evidence, not independent rows:
      // the repaired name-check pass makes name-only deltas noisy. This
      // boundary also matches the published full-run count of 598 changed rows.
      const changed = priorStatus !== currentStatus || finalChanged || redirectChanged;

      result.transitions.push({
        personId,
        personName: subject.person_name ?? "Unknown candidate",
        url: rec.url,
        urlSha256: rec.url_sha256 ?? null,
        sourceHost,
        finalUrl: currentFinal,
        currentHost: currentHost || null,
        priorStatus,
        currentStatus,
        priorFinalUrl: priorFinal,
        priorRedirected,
        currentRedirected,
        priorNameFound,
        currentNameFound,
        transition,
        checkedAt: rec.checked_at ?? null,
        statusCode: rec.status_code === "" ? null : Number(rec.status_code) || null,
        charCount: Number(rec.char_count) || 0,
        elapsedMs: Number(rec.elapsed_ms) || null,
        error: clean(rec.error),
        hostChanged,
        finalChanged,
        redirectChanged,
        nameFlip,
        changed,
      });
    }
  }

  return result;
}
