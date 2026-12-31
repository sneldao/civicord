import type { APIRoute } from "astro";
import releaseRaw from "../../../data/research-release.json";

export const prerender = true;

export const GET: APIRoute = () => {
  const release = releaseRaw as any;
  return new Response(JSON.stringify({
    schema: "civicord.research-release-index/v0",
    current: release.releaseId,
    releases: [{
      id: release.releaseId,
      title: release.title,
      releaseDate: release.releaseDate,
      href: release.canonicalManifestPath,
      artifactCoreHash: release.artifactCoreHash,
    }],
  }, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
};
