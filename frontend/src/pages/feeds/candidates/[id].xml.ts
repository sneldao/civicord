import type { APIRoute } from "astro";
import candidatesRaw from "../../../data/candidates.json";
import claimDiffsRaw from "../../../data/claim_diffs.json";
import refreshRaw from "../../../data/evidence-refresh-20261215.json";
import { candidateFeedItems, feedDescription, rssFeed } from "../../../lib/feeds";

export const prerender = true;

function people(): any[] {
  return Array.isArray(candidatesRaw) ? candidatesRaw as any[] : ((candidatesRaw as any).default ?? []);
}

export function getStaticPaths() {
  return people().map((person) => ({ params: { id: person.id } }));
}

export const GET: APIRoute = ({ params }) => {
  const person = people().find((row) => row.id === params.id);
  if (!person) {
    return new Response("candidate not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const claims = ((claimDiffsRaw as { byPerson?: Record<string, any> }).byPerson ?? {}) as Record<string, any>;
  const refresh = ((refreshRaw as any)?.byPerson ?? {})[person.id] ?? null;
  const items = candidateFeedItems(person, claims[person.id], refresh);
  return new Response(rssFeed({
    title: `Civicord — ${person.name}`,
    link: `/candidates/${encodeURIComponent(person.id)}`,
    feedUrl: `/feeds/candidates/${encodeURIComponent(person.id)}.xml`,
    description: feedDescription(`Evidence-feed items for ${person.name}.`),
    items,
  }), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
};
