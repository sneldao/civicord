import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import contentDiffsRaw from "../data/content_diffs.json";
import { refreshCompactTransition, refreshForPerson } from "../lib/refresh";

export const prerender = true;

// Compact per-website ledger for /browse: the full 2,375-row table as data
// instead of 2.8MB of server-rendered HTML. The page server-renders the first
// 50 rows (no-JS + first paint) and hydrates the rest from here on boot.
// Positional rows keep it small; see ROW for the field order.
const diffsRoot: unknown = contentDiffsRaw as unknown;
// [id, name, ens|"", sig|"", partyIdx[], election, url, posts[], statusClass, redirected01, finalUrl|"", changeSignal, refreshClass|"", refreshTransition|""]

export const GET: APIRoute = async () => {
  const all = await getCollection("candidates");
  const candidates = all.map((e) => e.data).sort((a, b) => a.name.localeCompare(b.name));
  const byPerson = ((diffsRoot as { byPerson?: Record<string, { significance?: unknown }> })?.byPerson ?? {});
  const sigOf = (id: string): string => {
    const s = byPerson[id]?.significance;
    return typeof s === "string" ? s : "";
  };

  const parties: string[] = [];
  const partyIds = new Map<string, number>();
  const partyId = (name: string): number => {
    const hit = partyIds.get(name);
    if (hit !== undefined) return hit;
    const id = parties.length;
    parties.push(name);
    partyIds.set(name, id);
    return id;
  };

  const rows: Array<[string, string, string, string, number[], string, string, string[], string, number, string, string, string, string]> = [];
  for (const c of candidates) {
    const sig = sigOf(c.id);
    const ens = c.onchain?.ens ?? "";
    for (const w of c.websites) {
      const refresh = refreshForPerson(c.id);
      rows.push([
        c.id,
        c.name,
        ens,
        sig,
        w.parties.map((p) => partyId(p)),
        w.elections[0] ?? "",
        w.url,
        w.posts,
        w.audit?.statusClass ?? "not_audited",
        w.audit?.redirected ? 1 : 0,
        w.audit?.finalUrl ?? "",
        w.changeSignal ?? "unaudited",
        refresh?.reviewClass ?? "unchanged",
        refresh ? refreshCompactTransition(refresh) : "",
      ]);
    }
  }
  return new Response(JSON.stringify({ parties, rows }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
};
