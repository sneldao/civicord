// Fake host for listing captures — serves the bundle + fake-sdk and answers
// host calls over HTTP test endpoints. Synthetic data only.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const bundleDir = join(here, "..", "bundle");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 4621);

const kv = new Map();
let entryPayload = null;
let startup = { fail: false, delayMs: 0 };
let script = [];
// web.fetch mode for listing captures: "ok" returns readable text,
// "refused" returns a per-page HTTP_403 (still the production {pages} shape).
let fetchMode = { mode: "ok" };

const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const json = (v) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
  const body = async () => {
    const d = await new Promise((r) => { let a = ""; req.on("data", (c) => (a += c)); req.on("end", () => r(a)); });
    try { return JSON.parse(d || "{}"); } catch { return { __bad: true }; }
  };

  if (url.pathname === "/__kv") {
    const args = await body();
    if (args.op === "get") return json({ value: kv.has(args.key) ? kv.get(args.key) : null });
    if (args.op === "set") {
      if (args.value === null) kv.delete(args.key); else kv.set(args.key, args.value);
      return json({ ok: true, result: null });
    }
    if (args.op === "list") return json({ items: [...kv.keys()].filter((k) => k.startsWith(args.prefix || "")).map((key) => ({ key })) });
  }
  if (url.pathname === "/__llm") {
    await body();
    const next = script.length ? script.shift() : { text: "{}" };
    return json({ ok: true, result: { role: "assistant", content: { type: "text", text: next.text }, model: "fake-model", stopReason: next.stopReason ?? "endTurn" } });
  }
  if (url.pathname === "/__fetch") {
    const args = await body();
    const u = args?.urls?.[0] ?? "https://example.com/";
    if (fetchMode.mode === "refused") {
      return json({ ok: true, result: { pages: [{ url: u, ok: false, final_url: u, title: null, content: null, truncated: false, error: "HTTP_403" }], quota_consumed: 0 } });
    }
    if (fetchMode.mode === "quota") {
      return json({ ok: false, error: { code: "APP_ERR_QUOTA_EXCEEDED", message: "Quota exhausted, unable to continue using Anna service." } });
    }
    const title = u.includes("exeter") ? "Exeter — Civicord" : "Example Domain";
    const content = u.includes("exeter")
      ? "Exeter — Civicord. Three of three sites responding. One redirected."
      : "Example Domain. This domain is for use in illustrative examples.";
    return json({ ok: true, result: { pages: [{ url: u, ok: true, final_url: u, title, content, truncated: false, error: null }], quota_consumed: 1 } });
  }
  if (url.pathname === "/__fetch-mode" && req.method === "POST") { fetchMode = { ...fetchMode, ...(await body()) }; return json({ ok: true }); }
  if (url.pathname === "/__script") { script = (await body()).responses || []; return json({ ok: true }); }
  if (url.pathname === "/__startup" && req.method === "POST") { startup = { ...startup, ...(await body()) }; return json({ ok: true }); }
  if (url.pathname === "/__startup") return json(startup);
  if (url.pathname === "/__entry" && req.method === "POST") { entryPayload = (await body()).payload ?? null; return json({ ok: true }); }
  if (url.pathname === "/__entry") return json({ payload: entryPayload });
  if (url.pathname === "/__dump") return json({ kv: Object.fromEntries(kv) });
  if (url.pathname === "/__reset") { kv.clear(); script = []; startup = { fail: false, delayMs: 0 }; entryPayload = null; fetchMode = { mode: "ok" }; return json({ ok: true }); }

  let path = url.pathname === "/" ? "/index.html" : url.pathname;
  let file;
  if (path === "/static/anna-apps/_sdk/latest/index.js") file = join(here, "fake-sdk.js");
  else {
    file = join(bundleDir, path);
    if (!file.startsWith(bundleDir)) { res.writeHead(403); return res.end(); }
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "text/plain" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
server.listen(PORT, HOST, () => console.log(`fake host on http://${HOST}:${PORT}`));
