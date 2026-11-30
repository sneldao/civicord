// Civicord — Anna App bundle entry. No model-written text is ever rendered
// or saved: the model only selects a slug/indexes/focus from a closed
// shortlist; every sentence on screen comes from the committed snapshot.

import { loadIndex, loadSeat } from "./data.js";
import { shortlist, buildRoutePrompt, parseRoute, routePayload, sanitizeRouteExtras } from "./route.js";
import { extractUrls, gateLiveCheck, runLiveCheck } from "./livecheck.js";
import { renderAnswer, answerAsText, HEADER } from "./render.js";
import {
  readActiveTask,
  writeCheckpoint,
  clearCheckpoint,
  saveAnswer,
  readLastAnswer,
} from "./recovery.js";
import { withTimeout, unwrap } from "./session.js";

const SDK_URL = "/static/anna-apps/_sdk/latest/index.js";
const CONNECT_TIMEOUT_MS = 8_000;
const SNAPSHOT_TIMEOUT_MS = 8_000;
const ROUTE_MAX_TOKENS = 200;

const $ = (id) => document.getElementById(id);
const els = {
  startupPanel: $("startup-panel"),
  startupMessage: $("startup-message"),
  startupRetry: $("btn-startup-retry"),
  startupHelp: $("startup-help"),
  root: $("root"),
  screens: {
    ask: $("screen-ask"),
    run: $("screen-run"),
    answer: $("screen-answer"),
    error: $("screen-error"),
  },
  standing: $("standing-line"),
  question: $("question-input"),
  btnAsk: $("btn-ask"),
  examples: $("example-questions"),
  shortlistBox: $("shortlist-box"),
  shortlistList: $("shortlist-list"),
  feed: $("run-feed"),
  doc: $("answer-doc"),
  btnCopy: $("btn-copy"),
  btnAgain: $("btn-again"),
  lastCard: $("last-answer-card"),
  lastLine: $("last-answer-line"),
  btnLast: $("btn-last-answer"),
  errorMessage: $("error-message"),
  btnErrorRetry: $("btn-error-retry"),
  btnErrorHome: $("btn-error-home"),
  liveCheck: $("btn-live-check"),
};

let anna = null;
let index = null;
let activeRunId = null;
let currentBlocks = null;
let currentSeatDoc = null;
let lastAnswer = null;

const showScreen = (name) => {
  for (const [k, el] of Object.entries(els.screens)) el.hidden = k !== name;
};

function showError(msg) {
  els.errorMessage.textContent = msg;
  showScreen("error");
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ── startup ─────────────────────────────────────────────────────────────

function startupFail(msg) {
  els.startupMessage.textContent = msg;
  els.startupRetry.hidden = false;
  els.startupHelp.hidden = false;
}

async function boot() {
  els.startupRetry.hidden = true;
  els.startupHelp.hidden = true;
  els.startupMessage.textContent = "Opening the ledger…";
  try {
    const { AnnaAppRuntime } = await import(SDK_URL);
    anna = await withTimeout(AnnaAppRuntime.connect(), CONNECT_TIMEOUT_MS, "connecting to the host");
  } catch {
    startupFail("Could not reach the host.");
    return;
  }
  try {
    index = await withTimeout(loadIndex(), SNAPSHOT_TIMEOUT_MS, "loading the snapshot");
    if (!index?.seats?.length) throw new Error("empty snapshot");
  } catch {
    startupFail("The snapshot could not be loaded.");
    return;
  }
  try { anna.window?.set_title?.({ title: "Civicord" }); } catch { /* cosmetic */ }

  els.standing.textContent = `${index.auditLabel ? `Recorded ${index.auditLabel}. ` : ""}${index.standingLine}`;

  els.startupPanel.hidden = true;
  els.root.hidden = false;
  wire();
  wireEntryPayload();
  restoreCheckpoint();
  showScreen("ask");
  refreshLast();
}

// Mention-driven: the host assistant opens this window with a payload. A
// payload that already names a record renders it directly — zero model
// calls, the same closed-set checks as the ask flow. Anything ambiguous
// degrades to the tappable shortlist, never to a second model call.
function wireEntryPayload() {
  const apply = (p) => {
    const r = routePayload(p, index);
    if (!r) return;
    if (r.kind === "prefill") {
      els.question.value = r.question;
      return;
    }
    if (r.kind === "direct") {
      const extras = sanitizeRouteExtras(p, r.seat);
      answerFor(r.slug, extras.candidates, extras.focus, p.question || r.seat.name, `p-${Date.now()}`);
      return;
    }
    if (r.kind === "shortlist") {
      els.shortlistBox.hidden = false;
      renderShortlistOptions(r.seats);
      showScreen("ask");
      return;
    }
    // no-match: name the constituency — offer the same fallback the ask flow uses
    renderShortlistOptions(index.seats.filter((s) => s.candidates?.length).slice(0, 12));
    showScreen("ask");
  };
  try {
    if (anna.entryPayload) apply(anna.entryPayload);
    anna.on?.("entry_payload", apply);
  } catch { /* best-effort */ }
}

// The live check is offered only when the host provides agent sessions AND
// the seat records at least one site URL; it is reset (hidden) per answer.
function resetLiveCheck(seat) {
  const box = document.getElementById("live-check");
  const out = document.getElementById("live-check-out");
  const status = document.getElementById("live-check-status");
  if (out) out.replaceChildren();
  if (status) status.textContent = "";
  if (box) box.hidden = true;
  const btn = document.getElementById("btn-live-check");
  if (btn) btn.hidden = !(anna?.agent?.session && extractUrls(seat ?? {}).length > 0);
}

// The AI live check: optional, labeled, never saved. The committed record
// above stays the only thing this app persists.
async function liveCheckNow() {
  if (!currentSeatDoc) return;
  const box = document.getElementById("live-check");
  const out = document.getElementById("live-check-out");
  const btn = document.getElementById("btn-live-check");
  if (!box || !out || btn?.disabled) return;
  box.hidden = false;
  const status = document.getElementById("live-check-status");
  out.replaceChildren();
  if (btn) btn.disabled = true;
  status.textContent = "Asking an AI agent to fetch the recorded sites now…";
  try {
    const text = await runLiveCheck(anna, currentSeatDoc, index.auditDate, {
      onToken: () => {},
    });
    // Grounding gate: only URL-grounded lines render (see livecheck.js).
    const lines = gateLiveCheck(text, extractUrls(currentSeatDoc));
    if (!lines.length) {
      status.textContent = "The live check returned nothing that matches the recorded URLs — the record above is unchanged.";
    } else {
      for (const line of lines) out.append(el("p", "", line));
      status.textContent = "";
    }
  } catch (e) {
    status.textContent = `The live check could not run — ${e?.message ?? "unknown error"}. The record above is unchanged.`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function restoreCheckpoint() {
  try {
    const t = await withTimeout(readActiveTask(anna), SNAPSHOT_TIMEOUT_MS, "reading saved work");
    if (t.status === "valid") els.question.value = t.checkpoint.question;
  } catch { /* ask screen still works */ }
}

// ── examples & shortlist ────────────────────────────────────────────────

const EXAMPLE_TEMPLATES = [
  (s) => `are any campaign sites in ${s.name} gone?`,
  (s) => `what did the check record for ${s.name}?`,
  (s) => `did any wording disappear from sites in ${s.name}?`,
];

function wire() {
  els.startupRetry.onclick = () => boot();
  els.btnAsk.onclick = () => ask();
  els.question.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) ask();
  });
  els.btnAgain.onclick = () => showScreen("ask");
  els.btnErrorHome.onclick = () => showScreen("ask");
  els.btnErrorRetry.onclick = () => ask();
  els.btnLast.onclick = () => { if (lastAnswer) openSaved(lastAnswer); };
  els.liveCheck?.addEventListener("click", () => liveCheckNow());
  els.btnCopy.onclick = () => {
    if (!currentBlocks) return;
    navigator.clipboard?.writeText(answerAsText(currentBlocks)).then(
      () => { els.btnCopy.textContent = "Copied"; setTimeout(() => (els.btnCopy.textContent = "Copy as text"), 1500); },
      () => {},
    );
  };

  const picks = index.seats.filter((s) => s.candidates?.length > 0).slice(0, 60);
  const chosen = [picks[0], picks[Math.floor(picks.length / 2)], picks[picks.length - 1]].filter(Boolean);
  chosen.forEach((seat, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "example-btn";
    b.textContent = EXAMPLE_TEMPLATES[i % EXAMPLE_TEMPLATES.length](seat);
    b.onclick = () => { els.question.value = b.textContent; };
    els.examples.append(b);
  });
}

function renderShortlistOptions(seats) {
  els.shortlistList.replaceChildren();
  for (const s of seats) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "seat-btn";
    b.append(el("span", "", s.name), el("span", "region", s.region ?? ""));
    b.onclick = () => {
      els.shortlistBox.hidden = true;
      answerFor(s.slug, [], "overview");
    };
    els.shortlistList.append(b);
  }
  els.shortlistBox.hidden = false;
}

// ── run ─────────────────────────────────────────────────────────────────

function feed(tag, text) {
  const row = el("div", "feed-row");
  row.append(el("span", "kicker", tag), el("span", "feed-note", text));
  els.feed.append(row);
}

async function ask() {
  const question = els.question.value.trim();
  if (!question) return;
  const runId = `q-${Date.now()}`;
  activeRunId = runId;
  els.feed.replaceChildren();
  els.shortlistBox.hidden = true;
  showScreen("run");
  await writeCheckpoint(anna, { v: 1, id: runId, question }).catch(() => {});

  const short = shortlist(question, index);
  feed("shortlist", short.length ? `${short.length} seat${short.length === 1 ? "" : "s"} match the ledger` : "no seat matches");

  if (short.length === 0) {
    feed("route", "name a constituency — the model is not asked when nothing matches");
    renderShortlistOptions(index.seats.filter((s) => s.candidates?.length).slice(0, 12));
    showScreen("ask");
    return;
  }

  let route;
  try {
    feed("route", "asking the model to pick a record");
    const res = unwrap(await anna.llm.complete({
      messages: [{ role: "user", content: { type: "text", text: buildRoutePrompt(question, short) } }],
      maxTokens: ROUTE_MAX_TOKENS,
    }));
    if (activeRunId !== runId) return;
    const text = res?.content?.text ?? res?.content?.[0]?.text ?? "";
    route = parseRoute(text, short);
  } catch (e) {
    if (activeRunId !== runId) return;
    feed("route", "the reply was not a valid route — pick a seat instead");
    renderShortlistOptions(short);
    showScreen("ask");
    return;
  }

  if (!route.slug) {
    feed("route", "no seat chosen — pick one");
    renderShortlistOptions(short);
    showScreen("ask");
    return;
  }
  answerFor(route.slug, route.candidates, route.focus, question, runId);
}

async function answerFor(slug, candidates, focus, question, runId) {
  try {
    feed("record", `rendering ${slug} from the snapshot`);
    const seat = await loadSeat(slug);
    if (runId && activeRunId !== runId) return;
    currentSeatDoc = seat;
    resetLiveCheck(seat);
    const blocks = renderAnswer(seat, { candidates, focus }, index);
    renderBlocks(blocks);

    if (question) {
      const record = { question, slug, candidates, focus, auditDate: index.auditDate, at: Date.now() };
      try {
        await saveAnswer(anna, record);
        await clearCheckpoint(anna);
      } catch { /* still show the answer */ }
      refreshLast();
    }
  } catch (e) {
    if (runId && activeRunId !== runId) return;
    showError(`Could not open the record — ${e?.message ?? "unknown error"}.`);
  }
}

// ── answer view ─────────────────────────────────────────────────────────

function renderBlocks(b) {
  els.doc.replaceChildren();
  els.doc.append(el("h1", "", b.header));
  els.doc.append(el("p", "route-line", `${b.routeLabel} · ${b.auditLabel}`));
  els.doc.append(el("p", "speech", b.speech));

  const limits = el("div", "limits");
  limits.append(el("span", "block-label", "Limits — always"));
  const ul = el("ul", "plain");
  for (const l of b.limits) ul.append(el("li", "", l));
  limits.append(ul);
  els.doc.append(limits);

  if (b.about.length) {
    els.doc.append(el("span", "block-label", "About your question"));
    const ul2 = el("ul", "plain");
    for (const a of b.about) ul2.append(el("li", "", a));
    els.doc.append(ul2);
  }
  if (b.words.length) {
    els.doc.append(el("span", "block-label", "What happened to the words"));
    for (const w of b.words) els.doc.append(el("p", "", w));
  }

  els.doc.append(el("hr", "rule"));
  const a = el("a", "record-link", "Open the full record");
  a.href = b.record;
  a.target = "_blank";
  a.rel = "noopener";
  els.doc.append(a, el("p", "source-line", b.source));

  currentBlocks = b;
  showScreen("answer");
}

async function openSaved(record) {
  try {
    const seat = await loadSeat(record.slug);
    currentSeatDoc = seat;
    resetLiveCheck(seat);
    renderBlocks(renderAnswer(seat, { candidates: record.candidates, focus: record.focus }, index));
  } catch (e) {
    showError(`The saved answer could not be re-rendered — ${e?.message ?? "unknown error"}.`);
  }
}

async function refreshLast() {
  try {
    const r = await readLastAnswer(anna);
    if (r) {
      lastAnswer = r;
      els.lastLine.textContent = `${r.question} — ${r.slug}`;
      els.lastCard.hidden = false;
      return;
    }
  } catch { /* none */ }
  els.lastCard.hidden = true;
}

boot();
