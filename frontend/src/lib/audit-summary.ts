// Shared audit arithmetic for the UK pages. Counts are candidate-linked
// checks (one per candidate website row), distinct stored addresses, and
// redirect flags — three different denominators that must not be conflated.

type Site = {
  url: string;
  audit?: { statusClass: string; redirected?: boolean } | null;
};

export function auditSummary<T extends Site>(sites: T[]) {
  const audited = sites.filter((w) => w.audit);
  const byUrl = new Map<string, T>();
  for (const w of audited) {
    const prev = byUrl.get(w.url);
    if (
      prev &&
      (prev.audit?.statusClass !== w.audit?.statusClass ||
        !!prev.audit?.redirected !== !!w.audit?.redirected)
    ) {
      throw new Error(`Conflicting audit outcomes for ${w.url}`);
    }
    byUrl.set(w.url, w);
  }
  const failed = (w: T) =>
    ["dns_error", "connection_error"].includes(w.audit?.statusClass ?? "");
  const live = audited.filter((w) => w.audit?.statusClass === "live");
  const gone = audited.filter(failed);
  const redirected = audited.filter((w) => w.audit?.redirected);
  const liveAndRedirected = live.filter((w) => w.audit?.redirected).length;
  const uniqueAudited = byUrl.size;
  const uniqueGone = [...byUrl.values()].filter(failed).length;
  return { audited, live, gone, redirected, liveAndRedirected, uniqueAudited, uniqueGone };
}

export function coverage(seats: { stats?: { sites: number } }[]) {
  return {
    total: seats.length,
    represented: seats.filter((s) => (s.stats?.sites ?? 0) > 0).length,
  };
}
