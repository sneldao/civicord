import type { APIRoute } from "astro";
import releaseRaw from "../../../../data/research-release.json";
import releaseText from "../../../../data/research-release.json?raw";

export const prerender = true;

export function getStaticPaths() {
  return [{ params: { id: (releaseRaw as any).releaseId } }];
}

export const GET: APIRoute = ({ params }) => {
  if (params.id !== (releaseRaw as any).releaseId) {
    return new Response("research release not found", { status: 404 });
  }
  return new Response(releaseText, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": "*",
    },
  });
};
