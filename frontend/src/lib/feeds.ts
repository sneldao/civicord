import { RECORD_ORIGIN, statusLabels } from "./record-copy.ts";
import { beforeAfterPairs, formatIsoDate, journalistTips, peopleOnSeat } from "./change-feed.ts";

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  date: string;
  description: string;
}

export interface FeedChannel {
  title: string;
  link: string;
  feedUrl: string;
  description: string;
  items: FeedItem[];
}

function xml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  }[ch] ?? ch));
}

function absolute(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${RECORD_ORIGIN}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

function utcDate(date: string): string {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : date;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return new Date(0).toUTCString();
  return parsed.toUTCString();
}

export function sortFeedItems(items: FeedItem[]): FeedItem[] {
  return [...items].sort((a, b) => {
    const byDate = Date.parse(utcDate(b.date)) - Date.parse(utcDate(a.date));
    return byDate || a.id.localeCompare(b.id);
  });
}

/** RSS 2.0 rather than a notification account: anyone can subscribe in a feed
 * reader, and the feed itself states that it is updated only when the public
 * evidence snapshot is republished. */
export function rssFeed(channel: FeedChannel): string {
  const items = sortFeedItems(channel.items).map((item) => `    <item>
      <title>${xml(item.title)}</title>
      <link>${xml(absolute(item.link))}</link>
      <guid isPermaLink="false">${xml(item.id)}</guid>
      <pubDate>${xml(utcDate(item.date))}</pubDate>
      <description>${xml(item.description)}</description>
    </item>`).join("\n");
  const latest = sortFeedItems(channel.items)[0]?.date ?? "1970-01-01";
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xml(channel.title)}</title>
    <link>${xml(absolute(channel.link))}</link>
    <atom:link xmlns:atom="http://www.w3.org/2005/Atom" href="${xml(absolute(channel.feedUrl))}" rel="self" type="application/rss+xml" />
    <description>${xml(channel.description)}</description>
    <lastBuildDate>${xml(utcDate(latest))}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

export function claimTipItems(byPerson: Record<string, any>, limit = 20): FeedItem[] {
  return journalistTips(byPerson, limit).map((tip) => ({
    id: `claim:${tip.personId}:${tip.afterDate}:${tip.beforeText.slice(0, 48)}`,
    title: `${tip.personName}: April wording not found on the ${tip.afterLabel} homepage`,
    link: `/candidates/${encodeURIComponent(tip.personId)}#claims`,
    date: tip.afterDate,
    description: [
      `Before (April 2025 scrape): ${tip.beforeText}`,
      `After (${tip.afterLabel} homepage fetch): not found.`,
      "A missing sentence is evidence for review, not proof it was removed. No replacement sentence is matched.",
      `Record: ${absolute(`/candidates/${encodeURIComponent(tip.personId)}#claims`)}`,
    ].join("\n"),
  }));
}

export function refreshEventItems(rows: any[], limit = 20): FeedItem[] {
  return [...rows]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, limit)
    .map((row) => ({
      id: `refresh:${row.key}`,
      title: `${row.name}: operational fetch changed ${String(row.transition).replace(" -> ", " → ")}`,
      link: `/candidates/${encodeURIComponent(row.personId)}`,
      date: row.checkedAt,
      description: [
        `${row.url} moved from ${row.priorStatus} to ${row.currentStatus} in the ${row.checkedAt} operational recheck.`,
        row.finalUrl ? `Final URL at fetch: ${row.finalUrl}.` : "No final URL was resolved.",
        row.reasons?.length ? `Why queued: ${row.reasons.join("; ")}.` : "Fetch-state movement was recorded.",
        "Operational fetch evidence only; not proof of intent, permanence, removal or wrongdoing.",
      ].join("\n"),
    }));
}

export function candidateFeedItems(person: any, claimDiff: any, refresh: any): FeedItem[] {
  const items: FeedItem[] = [];
  for (const pair of beforeAfterPairs(person.id, person.name, claimDiff).slice(0, 20)) {
    items.push({
      id: `claim:${person.id}:${claimDiff?.checked_at ?? "unknown"}:${pair.beforeText.slice(0, 48)}`,
      title: `${person.name}: April wording not found on the ${pair.afterLabel} homepage`,
      link: `/candidates/${encodeURIComponent(person.id)}#claims`,
      date: claimDiff?.checked_at ?? "1970-01-01",
      description: [
        `Before (${pair.beforeLabel} scrape): ${pair.beforeText}`,
        `After (${pair.afterLabel} homepage fetch): not found.`,
        "A missing sentence is evidence for review, not proof it was removed. No replacement sentence is matched.",
      ].join("\n"),
    });
  }
  if (refresh) {
    items.push({
      id: `refresh:${person.id}:${refresh.checkedAt}:${refresh.transition}`,
      title: `${person.name}: operational fetch changed ${String(refresh.transition).replace(" -> ", " → ")}`,
      link: `/candidates/${encodeURIComponent(person.id)}`,
      date: refresh.checkedAt,
      description: [
        `${refresh.url ?? person.websites?.[0]?.url ?? "Recorded URL"} moved from ${refresh.priorStatus} to ${refresh.currentStatus} in the ${refresh.checkedAt} operational recheck.`,
        refresh.finalUrl ? `Final URL at fetch: ${refresh.finalUrl}.` : "No final URL was resolved.",
        "Operational fetch evidence only; not proof of intent, permanence, removal or wrongdoing.",
      ].join("\n"),
    });
  }
  const firstAudit = person.websites?.find((w: any) => w.audit)?.audit;
  if (!items.length && firstAudit) {
    const label = statusLabels[firstAudit.statusClass] ?? firstAudit.statusClass;
    items.push({
      id: `audit:${person.id}:2026-09-07`,
      title: `${person.name}: September audit baseline is ${label}`,
      link: `/candidates/${encodeURIComponent(person.id)}`,
      date: "2026-09-07",
      description: "This is the current baseline item for the record feed. Future wording or fetch-state changes appear here after a public evidence snapshot is republished.",
    });
  }
  return items;
}

export function seatFeedItems(seatSlug: string, seatName: string, people: any[], claims: Record<string, any>, refreshRows: any[], limit = 40): FeedItem[] {
  const seatPeople = peopleOnSeat(people, seatName, seatSlug);
  const ids = new Set(seatPeople.map((person) => person.id));
  const scopedClaims = Object.fromEntries(Object.entries(claims).filter(([id]) => ids.has(id)));
  const scopedRefresh = refreshRows.filter((row) => ids.has(String(row.personId)));
  return sortFeedItems([...claimTipItems(scopedClaims, limit), ...refreshEventItems(scopedRefresh, limit)]).slice(0, limit);
}

export function feedDescription(scope: string): string {
  return `${scope} No account is required. Items are dated observations and become available only after Civicord republishes a public evidence snapshot; this is not a live monitor and not proof of intent.`;
}
