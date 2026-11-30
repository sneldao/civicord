// Listing-candidate captures — fake host + agent-browser, synthetic data only.
// These PNGs are layout captures, not model-quality evidence.
// Usage: node test/capture-listing.mjs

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
async function shot(name, expected, width, height) {
  await waitScreen(expected);
  await cli("set", "viewport", String(width), String(height));
  await fev('d=>document.activeElement?.blur()||true');
  await cli("screenshot", join(output, name), "--full");
}

const ROUTE = JSON.stringify({ slug: "gravesham", candidates: [], focus: "status" });

const server = spawn(process.execPath, [join(here, "fake-host-server.mjs")], { env: { ...process.env, PORT } });
let browserStarted = false;
try {
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("capture host did not start")), 8000);
    server.once("error", (e) => { clearTimeout(t); reject(e); });
    server.stdout.on("data", (d) => { if (String(d).includes("fake host on")) { clearTimeout(t); resolve(); } });
  });
  await mkdir(output, { recursive: true });
  await post("/__script", { responses: [{ text: ROUTE }] });

  browserStarted = true;
  await cli("open", BASE);
  await waitScreen("screen-ask");
  await shot("home.png", "screen-ask", 900, 800);
  await fev('d=>{d.getElementById("question-input").value="are any campaign sites in Gravesham gone?";return true}');
  await shot("input-or-running.png", "screen-ask", 900, 800);
  await fev('d=>{d.getElementById("btn-ask").click();return true}');
  await shot("result.png", "screen-answer", 900, 1100);
  await shot("result-mobile.png", "screen-answer", 320, 800);
  const dump = await post("/__dump");
  assert.ok(dump.kv["answers/last"], "answer saved to host storage");
  console.log("4 listing candidates captured for civicord.");
} finally {
  if (browserStarted) { try { await cli("close"); } catch {} }
  server.kill();
}
