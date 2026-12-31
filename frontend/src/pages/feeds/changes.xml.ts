import type { APIRoute } from "astro";
import claimDiffsRaw from "../../data/claim_diffs.json";
import morningLedgerRaw from "../../data/morning-ledger.json";
import { claimTipItems, feedDescription, refreshEventItems, rssFeed, sortFeedItems } from "../../lib/feeds";

export const prerender = true;

export const GET: APIRoute = () => {
  const claims = ((claimDiffsRaw as { byPerson?: Record<string, any> }).byPerson ?? {}) as Record<string, any>;
  const refreshRows = Array.isArray((morningLedgerRaw as any)?.rows) ? (morningLedgerRaw as any).rows : [];
  const items = sortFeedItems([...claimTipItems(claims, 24), ...refreshEventItems(refreshRows, 24)]).slice(0, 40);
  return new Response(rssFeed({
    title: "Civicord — campaign-web changes",
    link: "/journalists",
    feedUrl: "/feeds/changes.xml",
    description: feedDescription("UK campaign-website wording and operational fetch-state observations."),
    items,
  }), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
};
