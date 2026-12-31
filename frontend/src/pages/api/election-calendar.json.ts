import type { APIRoute } from "astro";
import calendarRaw from "../../data/election-calendar.json";

export const prerender = true;

export const GET: APIRoute = () => new Response(JSON.stringify(calendarRaw, null, 2), {
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=300",
    "access-control-allow-origin": "*",
  },
});
