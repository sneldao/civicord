import type { APIRoute } from "astro";
import candidatesRaw from "../../../data/candidates.json";
import constituenciesRaw from "../../../data/constituencies.json";
import claimDiffsRaw from "../../../data/claim_diffs.json";
import morningLedgerRaw from "../../../data/morning-ledger.json";
import { feedDescription, rssFeed, seatFeedItems } from "../../../lib/feeds";

export const prerender = true;

function seats(): any[] {
  return Array.isArray(constituenciesRaw) ? constituenciesRaw as any[] : ((constituenciesRaw as any).default ?? []);
}
function people(): any[] {
  return Array.isArray(candidatesRaw) ? candidatesRaw as any[] : ((candidatesRaw as any).default ?? []);
}

export function getStaticPaths() {
  return seats().map((seat) => ({ params: { slug: seat.slug } }));
}

export const GET: APIRoute = ({ params }) => {
  const seat = seats().find((row) => row.slug === params.slug);
  if (!seat) {
    return new Response("constituency not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const claims = ((claimDiffsRaw as { byPerson?: Record<string, any> }).byPerson ?? {}) as Record<string, any>;
  const refreshRows = Array.isArray((morningLedgerRaw as any)?.rows) ? (morningLedgerRaw as any).rows : [];
  const items = seatFeedItems(seat.slug, seat.name, people(), claims, refreshRows);
  return new Response(rssFeed({
    title: `Civicord — ${seat.name}`,
    link: `/constituencies/${encodeURIComponent(seat.slug)}`,
    feedUrl: `/feeds/seats/${encodeURIComponent(seat.slug)}.xml`,
    description: feedDescription(`Campaign-web observations in ${seat.name}.`),
    items,
  }), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
};
