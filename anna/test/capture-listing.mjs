// Listing-candidate captures — fake host + agent-browser, synthetic data only.
// These PNGs are layout captures, not model-quality evidence.
// Usage: node test/capture-listing.mjs
//
// Covers the v0.4 workspace flows: browse home, ask input, dossier
// result (+mobile), watchlist pinned (fetch), watchlist pasted-text pin
// (Tier 0, no fetch), watchlist refused, no-match (+mobile). The fake
// host serves web.fetch in the production {pages} shape (see
// fake-host-server.mjs /__fetch).

import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mkdir } from "node:fs/promises";

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const output = join(here, "../listing/candidate");
const SESSION = "civicord-anna-listing";
const PORT = "4623";
const BASE = `http://127.0.0.1:${PORT}`;
const cli = async (...a) => (await run("agent-browser", ["--session", SESSION, ...a])).stdout.trim();
const post = (p, b) => fetch(`${BASE}${p}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }).then((r) => r.json());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fev = async (js) => JSON.parse(await cli("eval", `((${js}))(document)`));
const screen = () => fev('d=>[...d.querySelectorAll(".screen")].find(s=>!s.hidden)?.id');
async function waitScreen(id) {
  for (let i = 0; i < 40; i += 1) {
    if (await screen() === id) return;
    await sleep(250);
  }
  assert.equal(await screen(), id);
}
async function waitJs(js, want = true) {
  for (let i = 0; i < 40; i += 1) {
    if ((await fev(js)) === want) return;
    await sleep(250);
  }
  assert.equal(await fev(js), want);
}
async function shot(name, expected, width, height) {
  await waitScreen(expected);
  await cli("set", "viewport", String(width), String(height));
  await fev('d=>document.activeElement?.blur()||true');
  await cli("screenshot", join(output, name), "--full");
}

const ROUTE = JSON.stringify({ slug: "gravesham", candidates: [], focus: "status" });
const NO_MATCH_Q = "What did the audit record for QA nonexistent constituency 9438?";

const server = spawn(process.execPath, [join(here, "fake-host-server.mjs")], { env: { ...process.env, PORT } });
let browserStarted = false;
try {
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("capture host did not start")), 8000);
    server.once("error", (e) => { clearTimeout(t); reject(e); });
    server.stdout.on("data", (d) => { if (String(d).includes("fake host on")) { clearTimeout(t); resolve(); } });
  });
  await mkdir(output, { recursive: true });
  await post("/__reset", {});
  await post("/__script", { responses: [{ text: ROUTE }] });

  browserStarted = true;
  await cli("open", BASE);
  await waitScreen("screen-browse");
  await shot("home.png", "screen-browse", 900, 1100);
  await fev('d=>{d.getElementById("btn-show-ask").click();return true}');
  await waitScreen("screen-ask");
  await fev('d=>{d.getElementById("question-input").value="are any campaign sites in Gravesham gone?";return true}');
  await shot("input-or-running.png", "screen-ask", 900, 800);
  await fev('d=>{d.getElementById("btn-ask").click();return true}');
  await shot("result.png", "screen-answer", 900, 1100);
  await shot("result-mobile.png", "screen-answer", 320, 800);
  const dump = await post("/__dump");
  assert.ok(dump.kv["answers/last"], "answer saved to host storage");

  // ── Watchlist pinned (the review's Exeter repro, live fetch ok) ──
  await post("/__fetch-mode", { mode: "ok" });
  await fev('d=>{d.getElementById("btn-again").click();return true}');
  await waitScreen("screen-ask");
  await fev('d=>{d.getElementById("btn-show-watchlist").click();return true}');
  await waitScreen("screen-watchlist");
  await fev('d=>{d.getElementById("pin-url-input").value="https://civicord.pages.dev/constituencies/exeter/";return true}');
  await fev('d=>{d.getElementById("btn-pin").click();return true}');
  await waitJs('d=>d.querySelectorAll(".pin-card").length>0');
  await shot("watchlist-pinned.png", "screen-watchlist", 900, 900);

  // ── Watchlist pasted-text pin (Tier 0 — no fetch even though the
  //    fetch mode below would refuse) ──
  await fev('d=>{d.getElementById("paste-label").value="Council statement, as published";d.getElementById("paste-text").value="The council will publish the budget on Tuesday. Funding is confirmed.";return true}');
  await fev('d=>{d.getElementById("btn-pin-paste").click();return true}');
  await waitJs('d=>d.querySelectorAll(".pin-card").length>=2');
  await shot("watchlist-paste.png", "screen-watchlist", 900, 1100);

  // ── Watchlist refused (non-record URL + HTTP_403, still {pages}) ──
  await post("/__fetch-mode", { mode: "refused" });
  await fev('d=>{d.getElementById("pin-url-input").value="https://example.com/refused-page";return true}');
  await fev('d=>{d.getElementById("btn-pin").click();return true}');
  await waitJs('d=>d.getElementById("pin-status").textContent.includes("refused")||d.getElementById("pin-status").textContent.includes("could not")');
  await shot("watchlist-refused.png", "screen-watchlist", 900, 900);

  // ── No-match (the review's synthetic query, zero seats) ──
  await fev('d=>{d.getElementById("btn-watchlist-back").click();return true}');
  await waitScreen("screen-ask");
  await fev(`d=>{d.getElementById("question-input").value=${JSON.stringify(NO_MATCH_Q)};return true}`);
  await fev('d=>{d.getElementById("btn-ask").click();return true}');
  await waitJs('d=>!d.getElementById("no-match-box").hidden');
  await shot("no-match.png", "screen-ask", 900, 800);
  await shot("no-match-mobile.png", "screen-ask", 320, 800);
  const seatBtns = await fev('d=>d.querySelectorAll("#no-match-box .seat-btn").length');
  assert.equal(seatBtns, 0, "no-match must offer zero seat buttons");

  console.log("9 listing candidates captured for civicord.");
} finally {
  if (browserStarted) { try { await cli("close"); } catch {} }
  server.kill();
}
