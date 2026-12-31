import type { APIRoute } from "astro";
import releaseRaw from "../../../../../data/research-release.json";
import candidatesText from "../../../../../data/candidates.json?raw";
import claimDiffsText from "../../../../../data/claim_diffs.json?raw";
import contentDiffsText from "../../../../../data/content_diffs.json?raw";
import refreshText from "../../../../../data/evidence-refresh-20261215.json?raw";
import morningLedgerText from "../../../../../data/morning-ledger.json?raw";
import kenyaRegisterText from "../../../../../data/kenya-seed.json?raw";
import kenyaCapturesText from "../../../../../data/kenya-captures.json?raw";
import electionCalendarText from "../../../../../data/election-calendar.json?raw";

export const prerender = true;

const FILES: Record<string, string> = {
  candidates: candidatesText,
  "claim-diffs": claimDiffsText,
  "content-diffs": contentDiffsText,
  "evidence-refresh-20261215": refreshText,
  "morning-ledger": morningLedgerText,
  "kenya-register": kenyaRegisterText,
  "kenya-captures": kenyaCapturesText,
  "election-calendar": electionCalendarText,
};

export function getStaticPaths() {
  return Object.keys(FILES).map((artifact) => ({
    params: { id: (releaseRaw as any).releaseId, artifact },
  }));
}

export const GET: APIRoute = ({ params }) => {
  const body = FILES[params.artifact ?? ""];
  if (params.id !== (releaseRaw as any).releaseId || !body) {
    return new Response("research release artifact not found", { status: 404 });
  }
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": "*",
    },
  });
};
