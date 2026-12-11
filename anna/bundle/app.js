// Civicord — Anna App bundle entry. No model-written text is ever rendered
// or saved: the model only selects a slug/indexes/focus from a closed
// shortlist; every sentence on screen comes from the committed snapshot.

import { loadIndex, loadSeat } from "./data.js";
import {
  shortlist,
  planAsk,
  buildRoutePrompt,
  parseRoute,
  routePayload,
  sanitizeRouteExtras,
  noMatchInfo,
  LEDGER_BROWSE_URL,
} from "./route.js";
import { extractUrls, gateLiveCheck, runLiveCheck } from "./livecheck.js";
import { PIN_LIMITS, PIN_MAX, buildRecordSnapshot, listPins, pinStatusLine, validatePinUrl } from "./pins.js";
import { pinUrl, checkPin, forgetPin, clearWatchlist } from "./watchlist.js";
import { pinFailCopy, modelFailCopy } from "./copy.js";
import { hostErrorCode, isStorageError } from "./errors.js";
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
    watchlist: $("screen-watchlist"),
    error: $("screen-error"),
  },
  standing: $("standing-line"),
  question: $("question-input"),
  btnAsk: $("btn-ask"),
  examples: $("example-questions"),
  shortlistBox: $("shortlist-box"),
  shortlistList: $("shortlist-list"),
  shortlistNote: $("shortlist-note"),
  noMatchBox: $("no-match-box"),
  noMatchTitle: $("no-match-title"),
  noMatchExplain: $("no-match-explain"),
  noMatchActions: $("no-match-actions"),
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

  // The watchlist needs the host's web.fetch; hide the door when absent.
  const watchBtn = document.getElementById("btn-show-watchlist");
  if (watchBtn) watchBtn.hidden = !anna?.web?.fetch;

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
    clearAskPanels();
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
    if (r.kind === "pin") {
      renderWatchlist();
      const input = document.getElementById("pin-url-input");
      if (input) input.value = r.url;
      showScreen("watchlist");
      return;
    }
    if (r.kind === "shortlist") {
      els.noMatchBox.hidden = true;
      renderShortlistOptions(r.seats, "Which seat did you mean?");
      showScreen("ask");
      return;
    }
    // no-match: an explicit state, never a list of unrelated seats
    const asked = r.asked || p?.question || "";
    clearAskPanels();
    renderNoMatch(noMatchInfo(asked, index, "payload"));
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
  document.getElementById("btn-show-watchlist")?.addEventListener("click", () => { renderWatchlist(); showScreen("watchlist"); });
  document.getElementById("btn-pin")?.addEventListener("click", () => pinNow());
  document.getElementById("btn-watchlist-back")?.addEventListener("click", () => showScreen("ask"));
  document.getElementById("pin-url-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") pinNow();
  });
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

function renderShortlistOptions(seats, label, note) {
  const heading = document.getElementById("shortlist-label");
  if (heading) heading.textContent = label ?? "Which seat did you mean?";
  if (els.shortlistNote) {
    els.shortlistNote.textContent = note ?? "";
    els.shortlistNote.hidden = !note;
  }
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

// The explicit no-match state: say so, name what the ledger covers, and
// offer recovery. No seat is ever listed here — the reviewer's "QA
// nonexistent constituency 9438" must not turn into a seat picker.
function renderNoMatch(info) {
  els.noMatchTitle.textContent = info.title;
  els.noMatchExplain.textContent = info.explain;
  const acts = els.noMatchActions;
  acts.replaceChildren();

  const browse = el("a", "ghost-btn", "Browse the ledger ↗");
  browse.href = LEDGER_BROWSE_URL;
  browse.target = "_blank";
  browse.rel = "noopener noreferrer";
  const again = el("button", "ghost-btn", "Ask differently");
  again.type = "button";
  again.onclick = () => { els.question.value = ""; els.question.focus(); };
  const pin = el("button", "textlink", "Pin a public page instead");
  pin.type = "button";
  pin.onclick = () => { renderWatchlist(); showScreen("watchlist"); };
  acts.append(browse, again, pin);

  els.noMatchBox.hidden = false;
  showScreen("ask");
  // Announce and move focus to the state, so a keyboard or screen-reader
  // user is told the question produced no match instead of being left on a
  // button whose panel changed underneath them.
  els.noMatchTitle.setAttribute("tabindex", "-1");
  els.noMatchTitle.focus({ preventScroll: false });
}

function clearAskPanels() {
  els.shortlistBox.hidden = true;
  els.noMatchBox.hidden = true;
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
  clearAskPanels();
  showScreen("run");
  await writeCheckpoint(anna, { v: 1, id: runId, question }).catch(() => {});

  const plan = planAsk(question, index);
  const short = plan.short;
  feed("shortlist", short.length ? `${short.length} seat${short.length === 1 ? "" : "s"} match the ledger` : "no seat matches");

  if (plan.kind === "no-match") {
    feed("route", "no record matches — the model is not asked and no unrelated seat is shown");
    renderNoMatch(noMatchInfo(question, index, "question"));
    return;
  }

  // One obvious answer needs no model: deterministic, faster, and it still
  // works when the model is unavailable or the account is out of quota.
  if (plan.kind === "direct") {
    feed("route", "one seat matches — no model call needed");
    answerFor(plan.seat.slug, [], "overview", question, runId);
    return;
  }

  let res;
  try {
    feed("route", "asking the model to pick a record");
    res = unwrap(await anna.llm.complete({
      messages: [{ role: "user", content: { type: "text", text: buildRoutePrompt(question, short) } }],
      maxTokens: ROUTE_MAX_TOKENS,
    }));
  } catch (e) {
    if (activeRunId !== runId) return;
    const code = hostErrorCode(e);
    feed("route", `the model is unavailable (${code}) — matching records offered instead`);
    renderShortlistOptions(short, "Matching records — options, not matches", modelFailCopy(code));
    showScreen("ask");
    return;
  }
  if (activeRunId !== runId) return;

  let route;
  try {
    const text = res?.content?.text ?? res?.content?.[0]?.text ?? "";
    route = parseRoute(text, short);
  } catch (e) {
    if (activeRunId !== runId) return;
    feed("route", "the reply was not a valid route — matching records offered instead");
    renderShortlistOptions(
      short,
      "Matching records — options, not matches",
      "The model's reply was not a valid route, so no record was selected. These are options, not matches.",
    );
    showScreen("ask");
    return;
  }

  if (!route.slug) {
    feed("route", "the model found no record that answers the question — these are options, not matches");
    renderShortlistOptions(
      short,
      "Closest records — options, not matches",
      "The model found no record that answers the question. These are options, not matches.",
    );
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

// ── watchlist ───────────────────────────────────────────────────────────

/** The bundled committed record for one of Civicord's own seat URLs. */
async function recordTextFor(slug) {
  const seatDoc = await loadSeat(slug);
  return buildRecordSnapshot(seatDoc, index);
}

function showPinRecovery(url, code, extra = {}) {
  const box = document.getElementById("pin-recovery");
  if (!box) return;
  box.replaceChildren();
  if (!["duplicate", "url", "private", "full"].includes(code)) {
    const retry = el("button", "ghost-btn", "Try again");
    retry.type = "button";
    retry.onclick = () => pinNow();
    box.append(retry);
  }
  if (validatePinUrl(url).ok) {
    const open = el("a", "ghost-btn", "Open the page ↗");
    open.href = url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    box.append(open);
  }
}

async function renderWatchlist() {
  const list = document.getElementById("pin-list");
  const limitsList = document.getElementById("pin-limits-list");
  const actions = document.getElementById("pin-list-actions");
  if (!list) return;
  list.replaceChildren();
  for (const l of PIN_LIMITS) {
    if (limitsList && !limitsList.hasChildNodes()) {
      const li = el("li", "", l);
      limitsList.append(li);
    }
  }
  let pins = [];
  try {
    pins = await listPins(anna);
  } catch { /* the list stays empty */ }

  if (actions) {
    actions.replaceChildren();
    if (pins.length) {
      actions.append(el("span", "hint", `${pins.length} of ${PIN_MAX} pins`));
      const all = el("button", "textlink danger", "Remove all");
      all.type = "button";
      all.onclick = () => confirmRemoveAll(all);
      actions.append(all);
    }
  }

  if (!pins.length) {
    list.append(el("p", "hint", "No pins yet. Pin a public page and the app keeps a dated snapshot of what it said."));
    return;
  }
  for (const pin of pins) {
    const card = el("div", "pin-card");
    const head = el("p", "pin-line");
    const a = el("a", "", pin.url);
    a.href = pin.url;
    a.rel = "noopener";
    a.target = "_blank";
    head.append(a);
    card.append(head);
    card.append(el("p", "hint", pinStatusLine(pin)));
    const row = el("div", "row-actions");
    const check = el("button", "ghost-btn");
    check.type = "button";
    check.textContent = "Check now";
    check.onclick = () => checkNow(pin, check, card);
    const copy = el("button", "ghost-btn");
    copy.type = "button";
    copy.textContent = "Copy citation";
    copy.onclick = () => {
      const lines = [
        `Civicord watchlist — ${pin.url}`,
        `Pinned ${new Date(pin.firstAt).toISOString().slice(0, 10)}.`,
        pinStatusLine(pin),
        "",
        "LIMITS",
        ...PIN_LIMITS.map((l) => `- ${l}`),
      ].join("\n");
      navigator.clipboard?.writeText(lines).then(() => {
        copy.textContent = "Copied";
        setTimeout(() => (copy.textContent = "Copy citation"), 1500);
      }, () => {});
    };
    const remove = el("button", "textlink danger", "Remove");
    remove.type = "button";
    remove.onclick = async () => {
      const status = document.getElementById("pin-status");
      try {
        const r = await forgetPin(anna, pin.id);
        if (status) {
          status.textContent = r.removed
            ? "Pin removed — the stored snapshot is deleted."
            : "That pin was already gone.";
        }
        renderWatchlist();
      } catch (e) {
        if (status) {
          status.textContent = `${pinFailCopy(isStorageError(e) ? "storage" : "fetch")} The pin was not removed.`;
        }
      }
    };
    row.append(check, copy, remove);
    card.append(row);
    list.append(card);
  }
}

// Two-click removal for "Remove all": no modal (hosts can block them), and
// a single stray click cannot erase every stored snapshot.
let removeAllTimer = null;
function confirmRemoveAll(btn) {
  if (btn.dataset.armed === "1") {
    clearTimeout(removeAllTimer);
    btn.dataset.armed = "";
    clearWatchlist(anna).then(
      (r) => {
        const status = document.getElementById("pin-status");
        if (status) status.textContent = `${r.removed} pin${r.removed === 1 ? "" : "s"} removed — nothing is stored.`;
        renderWatchlist();
      },
      () => {
        const status = document.getElementById("pin-status");
        if (status) status.textContent = `${pinFailCopy("storage")} Nothing was removed.`;
      },
    );
    return;
  }
  btn.dataset.armed = "1";
  btn.textContent = "Remove all — click again to confirm";
  removeAllTimer = setTimeout(() => {
    btn.dataset.armed = "";
    btn.textContent = "Remove all";
  }, 4000);
}

async function pinNow() {
  const input = document.getElementById("pin-url-input");
  const status = document.getElementById("pin-status");
  const recovery = document.getElementById("pin-recovery");
  if (!input || !status) return;
  const url = input.value.trim();
  if (!url) return;
  status.textContent = "Fetching the page once — storing a dated snapshot…";
  recovery?.replaceChildren();
  try {
    const r = await pinUrl(anna, { url, recordText: recordTextFor });
    if (!r.ok) {
      status.textContent = `${pinFailCopy(r.error, { raw: r.raw, keys: r.keys })} Nothing was stored.`;
      showPinRecovery(url, r.error, r);
      return;
    }
    if (r.fallback) {
      status.textContent =
        `Pinned the app's committed record for this page (recorded ${index?.auditLabel ?? index?.auditDate ?? "in the ledger"}). ` +
        `The live page could not be fetched — ${pinFailCopy(r.fallback.code, { raw: r.fallback.raw })} The stored snapshot is the committed record, not a live fetch.`;
    } else {
      status.textContent = `Pinned. ${r.pin.checks[0].sentenceCount} sentences recorded, dated today — the record of what it said now exists.`;
    }
    input.value = "";
    recovery?.replaceChildren();
    renderWatchlist();
  } catch (e) {
    const code = isStorageError(e) ? "storage" : "fetch";
    status.textContent = `${pinFailCopy(code, { raw: e?.code ?? null })} Nothing was stored.`;
    showPinRecovery(url, code);
  }
}

async function checkNow(pin, btn, card) {
  const status = document.getElementById("pin-status");
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  document.getElementById("pin-recovery")?.replaceChildren();
  if (status) status.textContent = "One fetch, then a deterministic diff…";
  try {
    const updated = await checkPin(anna, pin);
    if (status) status.textContent = pinStatusLine(updated);
    renderWatchlist();
  } catch (e) {
    const code = isStorageError(e) ? "storage" : (e?.code ?? "fetch");
    if (status) status.textContent = `The check could not run — ${pinFailCopy(code, { raw: e?.raw })} The stored record is unchanged.`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

boot();
