import type { APIRoute } from "astro";
import { stewardGroups } from "../lib/steward";
import { serializeStewardGroups } from "../lib/steward-rows";

export const prerender = true;

// Compact per-group rows for /steward: the page server-renders the first
// rows of each group (no-JS + first paint) and hydrates the full tables
// from here. Exports read this same data (export-from-JSON), never the DOM.
// Positional tuples — field order in ../lib/steward-rows.ts.
export const GET: APIRoute = async () => {
  const { groups } = await stewardGroups();
  const body = JSON.stringify(serializeStewardGroups(groups));
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
};
