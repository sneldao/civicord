import refreshRaw from "../data/evidence-refresh-20261215.json";

export interface RefreshRow {
  url: string;
  priorStatus: string;
  currentStatus: string;
  priorFinalUrl: string | null;
  finalUrl: string | null;
  currentHost: string | null;
  priorRedirected: boolean | null;
  currentRedirected: boolean | null;
  priorNameFound: boolean | null;
  currentNameFound: boolean | null;
  transition: string;
  reviewClass: string;
  checkedAt: string;
  statusCode: number | null;
  error: string | null;
  hostChanged: boolean;
  finalChanged: boolean;
  redirectChanged: boolean;
  reasons: string[];
}

export interface RefreshPayload {
  source: {
    refresh: string;
    protocol: string;
    checkedAt: string;
    caveat: string;
  };
  totals: {
    uniqueUrls: number;
    subjectRows: number;
    changedRows: number;
    statusCounts: Record<string, number>;
    classCounts: Record<string, number>;
    transitionCounts: Record<string, number>;
  };
  byPerson: Record<string, RefreshRow>;
  unchangedPersonIds: string[];
}

export const EVIDENCE_REFRESH = refreshRaw as unknown as RefreshPayload;
export const REFRESH_SOURCE = EVIDENCE_REFRESH.source;
export const REFRESH_TOTALS = EVIDENCE_REFRESH.totals;
export const REFRESH_UNCHANGED_IDS = new Set(EVIDENCE_REFRESH.unchangedPersonIds);

export const REFRESH_STATUS_LABELS: Record<string, string> = {
  live: "responding",
  http_error: "HTTP error",
  dns_error: "DNS failure",
  connection_error: "connection failed",
  timeout: "timed out",
  robot_denied: "robots denied",
  ssl_error: "SSL error",
  other_error: "other error",
  unaudited: "not audited",
};

export const REFRESH_CLASS_LABELS: Record<string, string> = {
  "newly-unreachable": "newly unreachable",
  "domain-signal": "domain signal",
  "restored-or-repointed": "restored / repointed",
  "access-blocked": "access blocked",
  "redirect-shift": "redirect shift",
  "attestation-shift": "attestation shift",
  "status-shift": "status shift",
};

export function refreshForPerson(personId: string): RefreshRow | null {
  return EVIDENCE_REFRESH.byPerson[personId] ?? null;
}

export function wasOperationallyRefreshed(personId: string): boolean {
  return Boolean(EVIDENCE_REFRESH.byPerson[personId]) || REFRESH_UNCHANGED_IDS.has(personId);
}

export function refreshStatusLabel(status: string | null | undefined): string {
  return REFRESH_STATUS_LABELS[status ?? ""] ?? status ?? "not recorded";
}

export function refreshClassLabel(value: string | null | undefined): string {
  return REFRESH_CLASS_LABELS[value ?? ""] ?? value ?? "changed";
}

export function refreshTransitionLabel(row: RefreshRow): string {
  return `${refreshStatusLabel(row.priorStatus)} → ${refreshStatusLabel(row.currentStatus)}`;
}

export function refreshCompactTransition(row: RefreshRow): string {
  const short = (status: string) => ({
    live: "live",
    http_error: "HTTP err",
    dns_error: "DNS",
    connection_error: "conn",
    timeout: "timeout",
    robot_denied: "robots",
    ssl_error: "SSL",
    other_error: "error",
    unaudited: "unaudited",
  })[status] ?? status;
  const sameStatus = row.priorStatus === row.currentStatus;
  const movement = sameStatus ? (row.hostChanged ? " · host" : row.finalChanged ? " · final URL" : row.redirectChanged ? " · redirect" : "") : "";
  return `${short(row.priorStatus)} → ${short(row.currentStatus)}${movement}`;
}

export function refreshHostLabel(row: RefreshRow): string {
  try {
    const source = new URL(row.url).hostname.replace(/^www\./, "");
    const current = row.currentHost || "unresolved";
    return source === current ? source : `${source} → ${current}`;
  } catch {
    return row.currentHost || "host not resolved";
  }
}

export function refreshDateLabel(value = REFRESH_SOURCE.checkedAt): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
