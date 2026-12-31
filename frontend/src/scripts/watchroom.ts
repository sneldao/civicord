import { ConvexClient } from "convex/browser";
import { api } from "../../convex/_generated/api.js";
import {
  REVIEW_CLASS_LABELS as classLabels,
  WORKFLOW_LABELS as workflowLabels,
  DISPOSITION_LABELS as dispositionLabels,
  FOLLOW_UP_LABELS as followUpLabels,
  defaultOperationalState,
} from "../lib/evidence-ops";

type WatchRow = Record<string, any> & {
  key: string;
  name: string;
  reviewClass: string;
  ops: ReturnType<typeof defaultOperationalState>;
};

type SharedReviewState = {
  workflowStatus: string;
  disposition: string;
  followUpKind: string;
  publicNote?: string;
  revision: number;
  stewardLabel?: string;
  updatedAt?: number;
};

type CurrentSteward = {
  displayLabel: string;
  role: string;
};

type BootData = {
  rows: Array<Record<string, any>>;
  importRunId: string;
  artifactHash: string;
};

type LivePage = {
  results: Array<Record<string, any>>;
  status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore?: (numItems: number) => unknown;
};

type LiveSubscription = (() => void) & {
  unsubscribe?: () => void;
};

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing watchroom element: ${id}`);
  return element as T;
}

const boot = JSON.parse($("watch-boot").textContent || "{}") as BootData;
const STATIC_ROWS = boot.rows;
const MAX_STATIC_RENDERED = 180;
const LIVE_PAGE_SIZE = 60;
let activeClass = "all";
let selectedKey: string | null = null;
let livePage: LivePage | null = null;
let liveUnavailable = false;
let liveSubscription: LiveSubscription | null = null;
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let liveLoadTimer: ReturnType<typeof setTimeout> | null = null;
const rowCache = new Map<string, WatchRow>();
const reviewStateByKey = new Map<string, SharedReviewState>();
const eventIdToRowKey = new Map<string, string>();
let currentSteward: CurrentSteward | null = null;
let stewardAuthConfigured = true;
const escapeMap: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "'": "&#39;",
  '"': "&quot;",
};
const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>'"]/g, (ch) => escapeMap[ch] ?? ch);
const yesno = (value: unknown) =>
  value === true ? "yes" : value === false ? "no" : "not recorded";
const classLabel = (key: string) => classLabels[key] || key.replaceAll("-", " ");

function normalizeRow(row: Record<string, any>): WatchRow {
  const normalized = {
    ...row,
    key: row.key ?? row.rowKey,
    name: row.name ?? row.personName,
  } as WatchRow;
  normalized.ops = row.ops ?? defaultOperationalState(normalized.reviewClass);
  const shared = reviewStateByKey.get(normalized.key);
  if (shared) {
    normalized.ops = {
      workflowStatus: shared.workflowStatus,
      disposition: shared.disposition,
      followUpKind: shared.followUpKind,
      publicNote: shared.publicNote,
    } as WatchRow["ops"];
  }
  rowCache.set(normalized.key, normalized);
  return normalized;
}

STATIC_ROWS.forEach(normalizeRow);

function queryText() {
  return $<HTMLInputElement>("queue-q").value.trim();
}

function filteredStaticRows() {
  const q = queryText().toLowerCase();
  return STATIC_ROWS.map(normalizeRow).filter((row) => {
    if (activeClass !== "all" && row.reviewClass !== activeClass) return false;
    if (!q) return true;
    return [row.name, row.party, row.post, row.url, row.finalUrl, row.sourceHost, row.currentHost]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

function rowHtml(row: WatchRow) {
  const ops = row.ops;
  return `
    <button type="button" class="queue-row ${selectedKey === row.key ? "is-selected" : ""}" data-row-key="${esc(row.key)}">
      <span class="queue-row-top">
        <span class="queue-row-main">
          <b>${esc(row.name)}</b>
          <small>${esc(row.party)} · ${esc(row.post)}</small>
        </span>
        <span class="queue-row-transition"><b>${esc(row.priorStatus)}</b><i>→</i><b>${esc(row.currentStatus)}</b></span>
      </span>
      <span class="queue-row-bottom">
        <span class="queue-row-state">
          <b>${esc(workflowLabels[ops.workflowStatus])}</b>
          <small>${esc(followUpLabels[ops.followUpKind])}</small>
        </span>
        <span class="queue-row-class">${esc(classLabel(row.reviewClass))}</span>
      </span>
    </button>
  `;
}

function setLoadMoreState() {
  const button = $<HTMLButtonElement>("load-more");
  if (!livePage || liveUnavailable || livePage.status === "Exhausted") {
    button.hidden = true;
    return;
  }
  button.hidden = false;
  button.disabled = livePage.status === "LoadingMore" || livePage.status === "LoadingFirstPage";
  button.textContent = livePage.status === "LoadingMore" ? "loading…" : "load more live results";
}

function renderRows(rows: WatchRow[], meta: string, live = false) {
  const rendered = live ? rows : rows.slice(0, MAX_STATIC_RENDERED);
  $("queue-count").textContent = meta;
  if (!rendered.length) {
    $("queue-list").innerHTML = `<div class="empty-state"><b>No evidence events match.</b><span>Clear the search or choose a broader review class.</span></div>`;
    $("event-detail").hidden = true;
    $("event-empty").hidden = false;
    setLoadMoreState();
    return;
  }
  $("queue-list").innerHTML = rendered.map(rowHtml).join("");
  const selectedStillVisible = selectedKey && rendered.some((row) => row.key === selectedKey);
  const nextSelected = selectedStillVisible ? selectedKey : rendered[0]?.key;
  if (nextSelected) selectRow(nextSelected, false);
  setLoadMoreState();
}

function renderStaticRows() {
  const rows = filteredStaticRows();
  const scope = activeClass === "all" ? "all review classes" : classLabel(activeClass);
  const truncated = rows.length > MAX_STATIC_RENDERED ? ` · first ${MAX_STATIC_RENDERED} rendered` : "";
  renderRows(rows, `${rows.length.toLocaleString("en-GB")} events · ${scope}${truncated} · static snapshot`, false);
}

function renderLivePage(result: LivePage) {
  if (result.results.length === 0 && result.status === "LoadingFirstPage") return;
  if (liveLoadTimer) {
    clearTimeout(liveLoadTimer);
    liveLoadTimer = null;
  }
  livePage = result;
  const rows = result.results.map((row) => normalizeRow({ ...row, liveIndexed: true }));
  const scope = activeClass === "all" ? "all review classes" : classLabel(activeClass);
  const state = result.status === "Exhausted"
    ? `${rows.length.toLocaleString("en-GB")} events`
    : `${rows.length.toLocaleString("en-GB")} loaded`;
  renderRows(rows, `${state} · ${scope} · live Convex index`, true);
}

function evidenceRows(row: WatchRow): Array<[string, string]> {
  return [
    ["Original URL", `<a href="${esc(row.url)}" target="_blank" rel="noreferrer">${esc(row.url)}</a>`],
    ["Prior final URL", esc(row.priorFinalUrl || "not recorded")],
    ["Current final URL", `<a href="${esc(row.finalUrl)}" target="_blank" rel="noreferrer">${esc(row.finalUrl || "not recorded")}</a>`],
    ["Host movement", esc(`${row.sourceHost || "unknown"} → ${row.currentHost || "unknown"}`)],
    ["HTTP result", esc(row.statusCode ? `HTTP ${row.statusCode}` : row.error || "not recorded")],
    ["Redirect state", esc(`${yesno(row.priorRedirected)} → ${yesno(row.currentRedirected)}`)],
    ["Name attestation", esc(`${yesno(row.priorNameFound)} → ${yesno(row.currentNameFound)}`)],
    ["Fetch detail", esc(`${row.charCount ?? 0} normalized chars · ${row.elapsedMs ?? "unknown"} ms`)],
    ["Evidence event", `<code>${esc(`evidence:${row.key}`)}</code>`],
  ];
}

function mergeReviewState(rowKey: string, state: Record<string, any>) {
  const shared: SharedReviewState = {
    workflowStatus: state.workflowStatus,
    disposition: state.disposition,
    followUpKind: state.followUpKind,
    publicNote: state.publicNote ?? undefined,
    revision: state.revision ?? 0,
    stewardLabel: state.stewardLabel,
    updatedAt: state.updatedAt,
  };
  reviewStateByKey.set(rowKey, shared);
  if (state.eventId) eventIdToRowKey.set(String(state.eventId), rowKey);
  const row = rowCache.get(rowKey);
  if (row) {
    row.ops = {
      workflowStatus: shared.workflowStatus,
      disposition: shared.disposition,
      followUpKind: shared.followUpKind,
      publicNote: shared.publicNote,
    } as WatchRow["ops"];
  }
}

function rerenderQueue() {
  if (livePage && !liveUnavailable) renderLivePage(livePage);
  else renderStaticRows();
}

function updateReviewProgress() {
  document.querySelectorAll<HTMLElement>("[data-class-filter]").forEach((tile) => {
    const reviewClass = tile.dataset.classFilter || "";
    const count = reviewClass === "all"
      ? reviewStateByKey.size
      : STATIC_ROWS.filter((row) => row.reviewClass === reviewClass && reviewStateByKey.has(row.key ?? row.rowKey)).length;
    const target = tile.querySelector<HTMLElement>("[data-review-count]");
    if (target) target.textContent = `${count} reviewed`;
  });
}

function updateReviewPanel(row: WatchRow) {
  const shared = reviewStateByKey.get(row.key);
  const revision = shared?.revision ?? 0;
  $("review-revision").textContent = `revision ${revision}`;
  const publicNote = $("review-public-note");
  if (shared?.publicNote) {
    publicNote.hidden = false;
    publicNote.textContent = shared.publicNote;
  } else {
    publicNote.hidden = true;
    publicNote.textContent = "";
  }

  const hasLiveEventReference = row.liveIndexed === true;
  const canWrite = Boolean(currentSteward && hasLiveEventReference);
  const access = $("review-access");
  if (!hasLiveEventReference) {
    access.textContent = "The live evidence index did not return a writable reference for this row. Public evidence remains read-only.";
  } else if (!currentSteward) {
    access.textContent = stewardAuthConfigured
      ? "Sign in as a steward to record triage. Public evidence remains visible without an account."
      : "Steward access is being configured. Public evidence remains visible without an account.";
  } else {
    access.textContent = `Signed in as ${currentSteward.displayLabel}. This note and decision will be public.`;
  }
  const form = $<HTMLFormElement>("review-form");
  form.hidden = !canWrite;
  const stateKey = `${row.key}:${revision}`;
  if (form.dataset.stateKey !== stateKey) {
    form.dataset.stateKey = stateKey;
    $<HTMLSelectElement>("review-workflow").value = row.ops.workflowStatus;
    $<HTMLSelectElement>("review-disposition").value = row.ops.disposition;
    $<HTMLSelectElement>("review-followup").value = row.ops.followUpKind;
    $<HTMLTextAreaElement>("review-note").value = row.ops.publicNote ?? "";
  }
}

async function saveReview(event: SubmitEvent) {
  event.preventDefault();
  const status = $("review-status");
  if (!convexClient) {
    status.textContent = "Live index unavailable; triage was not saved.";
    return;
  }
  if (!selectedKey) return;
  const row = rowCache.get(selectedKey);
  if (row?.liveIndexed !== true || !currentSteward) {
    status.textContent = "A steward session and live evidence event are required.";
    return;
  }
  const shared = reviewStateByKey.get(row.key);
  const next = {
    workflowStatus: $<HTMLSelectElement>("review-workflow").value,
    disposition: $<HTMLSelectElement>("review-disposition").value,
    followUpKind: $<HTMLSelectElement>("review-followup").value,
    publicNote: $<HTMLTextAreaElement>("review-note").value.trim() || undefined,
  };
  const button = event.submitter instanceof HTMLButtonElement ? event.submitter : null;
  if (button) button.disabled = true;
  status.textContent = "Saving public triage…";
  try {
    const result = await convexClient.mutation(api.reviewOps.setReviewState, {
      importRunId: boot.importRunId,
      rowKey: row.key,
      expectedRevision: shared?.revision,
      ...next,
    } as any) as { revision: number; updatedAt: number };
    mergeReviewState(row.key, {
      liveIndexed: true,
      ...next,
      revision: result.revision,
      updatedAt: result.updatedAt,
      stewardLabel: currentSteward.displayLabel,
    });
    updateReviewProgress();
    updateReviewPanel(rowCache.get(row.key) ?? row);
    rerenderQueue();
    status.textContent = `Saved publicly as revision ${result.revision}.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = /revision|stale|conflict/i.test(message)
      ? "Another steward updated this lead first. The latest public state has been reloaded; review it before saving again."
      : `Triage was not saved: ${message}`;
  } finally {
    if (button) button.disabled = false;
  }
}

function renderActivity(rows: Array<Record<string, any>>) {
  const list = $("activity-list");
  if (!rows.length) {
    list.innerHTML = `<li class="muted">No shared triage decisions yet.</li>`;
    return;
  }
  list.innerHTML = rows.map((row) => {
    const rowKey = eventIdToRowKey.get(String(row.eventId));
    const evidence = rowCache.get(rowKey || "");
    const when = row.createdAt ? new Date(row.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "date unknown";
    const actor = row.stewardLabel || "steward";
    const note = row.publicNote ? `<p>${esc(row.publicNote)}</p>` : "";
    const subject = evidence ? `${evidence.name} · ${classLabel(evidence.reviewClass)}` : (rowKey || String(row.eventId));
    return `<li class="activity-item">
      <div><b>${esc(subject)}</b><small>${esc(when)} · ${esc(actor)} · revision ${esc(row.revision)}</small></div>
      <div><b>${esc(workflowLabels[row.workflowStatus] || row.workflowStatus)} · ${esc(dispositionLabels[row.disposition] || row.disposition)}</b><small>${esc(followUpLabels[row.followUpKind] || row.followUpKind)}</small>${note}</div>
    </li>`;
  }).join("");
}

function selectRow(key: string, scroll = true) {
  const row = rowCache.get(key);
  if (!row) return;
  selectedKey = key;
  document.querySelectorAll<HTMLElement>(".queue-row").forEach((el) => {
    el.classList.toggle("is-selected", el.getAttribute("data-row-key") === key);
  });
  $("event-empty").hidden = true;
  $("event-detail").hidden = false;
  $("event-class").textContent = `${classLabel(row.reviewClass)} · immutable evidence event`;
  $("event-title").textContent = row.name;
  $("event-subtitle").textContent = `${row.party} · ${row.post}`;
  $("event-workflow").textContent = workflowLabels[row.ops.workflowStatus];
  $("event-disposition").textContent = dispositionLabels[row.ops.disposition];
  $("event-followup").textContent = followUpLabels[row.ops.followUpKind];
  $("event-before").textContent = row.priorStatus;
  $("event-after").textContent = row.currentStatus;
  $("event-evidence").innerHTML = evidenceRows(row).map(([label, value]) => `
    <div><dt>${esc(label)}</dt><dd>${value}</dd></div>
  `).join("") + (row.reasons?.length ? `<div><dt>Why queued</dt><dd>${esc(row.reasons.join("; "))}</dd></div>` : "");
  $<HTMLAnchorElement>("event-record").href = `/candidates/${encodeURIComponent(row.personId)}`;
  $<HTMLAnchorElement>("event-final").href = row.finalUrl || row.url;
  updateReviewPanel(row);
  if (scroll) $("event-detail").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function unsubscribeLivePage() {
  if (liveLoadTimer) {
    clearTimeout(liveLoadTimer);
    liveLoadTimer = null;
  }
  if (!liveSubscription) return;
  liveSubscription();
  liveSubscription = null;
}

function liveArgs() {
  return {
    importRunId: boot.importRunId,
    reviewClass: activeClass === "all" ? null : activeClass,
    search: queryText() || null,
  };
}

function subscribeLivePage(client: ConvexClient) {
  unsubscribeLivePage();
  livePage = null;
  liveSubscription = client.onPaginatedUpdate_experimental(
    api.evidenceOps.paginateEvidenceEvents,
    liveArgs() as any,
    { initialNumItems: LIVE_PAGE_SIZE },
    renderLivePage as any,
    (error: Error) => {
      console.warn("Convex live index unavailable", error);
      liveUnavailable = true;
      unsubscribeLivePage();
      $("convex-status").textContent = "static snapshot · live index unavailable";
      renderStaticRows();
    },
  ) as LiveSubscription;
  liveLoadTimer = setTimeout(() => {
    if (livePage || liveUnavailable) return;
    console.warn("Convex live index timed out");
    liveUnavailable = true;
    unsubscribeLivePage();
    $("convex-status").textContent = "static snapshot · live index timed out";
    renderStaticRows();
  }, 8000);
}

function refreshAfterFilter(client: ConvexClient | null) {
  selectedKey = null;
  renderStaticRows();
  if (client && !liveUnavailable) subscribeLivePage(client);
}

const convexUrl = import.meta.env.PUBLIC_CONVEX_URL || "";
let convexClient: ConvexClient | null = null;
if (!convexUrl) {
  $("convex-status").textContent = "static snapshot · no Convex URL configured";
} else {
  try {
    convexClient = new ConvexClient(convexUrl, { unsavedChangesWarning: false });
    convexClient.onUpdate(
      api.evidenceOps.getImportRun,
      { importRunId: boot.importRunId },
      (run: { artifactHash?: string } | null) => {
        if (!run) {
          $("convex-status").textContent = "static snapshot · import not indexed yet";
          return;
        }
        $("convex-status").textContent = run.artifactHash === boot.artifactHash
          ? "live Convex index · artifact hash verified"
          : "live Convex index · artifact hash mismatch";
      },
      () => {
        $("convex-status").textContent = "static snapshot · live provenance unavailable";
      },
    );
    convexClient.onUpdate(
      api.evidenceOps.reviewClassCounts,
      { importRunId: boot.importRunId },
      (summary: { counts: Record<string, number> }) => {
        document.querySelectorAll<HTMLElement>("[data-class-filter]").forEach((tile) => {
          const key = tile.getAttribute("data-class-filter");
          if (!key) return;
          const count = summary.counts[key];
          const countEl = tile.querySelector<HTMLElement>("[data-class-count]");
          if (countEl && typeof count === "number") countEl.textContent = count.toLocaleString("en-GB");
        });
      },
      () => {},
    );
    convexClient.onUpdate(
      api.reviewOps.listReviewStates,
      { importRunId: boot.importRunId },
      (states: Array<Record<string, any>>) => {
        states.forEach((state) => {
          if (state.rowKey) mergeReviewState(String(state.rowKey), state);
        });
        updateReviewProgress();
        rerenderQueue();
      },
      () => {},
    );
    convexClient.onUpdate(
      api.reviewOps.listRecentReviewActivity,
      { limit: 8 },
      renderActivity,
      () => {
        $("activity-list").innerHTML = `<li class="muted">Shared triage history is unavailable right now; immutable evidence remains visible.</li>`;
      },
    );
    subscribeLivePage(convexClient);
  } catch (error) {
    console.warn("Convex client failed to initialise", error);
    $("convex-status").textContent = "static snapshot · live index unavailable";
  }
}

document.querySelectorAll<HTMLElement>("[data-class-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.getAttribute("data-class-filter");
    if (!key) return;
    activeClass = activeClass === key ? "all" : key;
    document.querySelectorAll<HTMLElement>("[data-class-filter]").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-class-filter") === activeClass);
    });
    refreshAfterFilter(convexClient);
  });
});
$("clear-class").addEventListener("click", () => {
  activeClass = "all";
  document.querySelectorAll<HTMLElement>("[data-class-filter]").forEach((el) => el.classList.remove("is-active"));
  refreshAfterFilter(convexClient);
});
$("load-more").addEventListener("click", () => {
  livePage?.loadMore?.(LIVE_PAGE_SIZE);
  setLoadMoreState();
});
$("review-form").addEventListener("submit", saveReview as EventListener);
$("queue-list").addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const row = event.target.closest("[data-row-key]");
  const key = row?.getAttribute("data-row-key");
  if (key) selectRow(key);
});
$("queue-q").addEventListener("input", () => {
  selectedKey = null;
  renderStaticRows();
  if (!convexClient || liveUnavailable) return;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => subscribeLivePage(convexClient), 180);
});
renderStaticRows();


// ---------------------------------------------------------------------------
// Steward authentication — WorkOS AuthKit session via the Pages worker.
// Signed-out visitors keep the full public read-only Watchroom; signing in
// only unlocks steward capabilities and never gates public evidence.
// ---------------------------------------------------------------------------

type AuthSession = {
  authenticated: boolean;
  user?: { id: string | null; email: string | null; name: string | null };
};

function authControl(): HTMLElement | null {
  return document.getElementById("auth-control");
}

function renderSignedOut() {
  const control = authControl();
  if (!control) return;
  const returnTo = encodeURIComponent(window.location.pathname + window.location.hash);
  control.innerHTML = `<a class="auth-signin" href="/api/auth/login?return=${returnTo}">Steward sign in</a>`;
}

function renderAuthUnavailable() {
  const control = authControl();
  if (!control) return;
  control.innerHTML = `<span class="auth-label" title="WorkOS deployment configuration is pending">Steward access pending</span>`;
}

async function fetchWorkosToken(): Promise<string | null> {
  try {
    const res = await fetch("/api/auth/token", { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { accessToken?: string };
    return data.accessToken ?? null;
  } catch {
    return null;
  }
}

async function initStewardAuth(client: ConvexClient | null) {
  const control = authControl();
  if (!control) return;
  let session: AuthSession | null = null;
  let authConfigured = true;
  try {
    const res = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 503) authConfigured = false;
    else if (res.ok) session = (await res.json()) as AuthSession;
    stewardAuthConfigured = authConfigured;
  } catch {
    session = null;
  }
  if (!session || !session.authenticated) {
    currentSteward = null;
    if (authConfigured) renderSignedOut();
    else renderAuthUnavailable();
    const selected = selectedKey ? rowCache.get(selectedKey) : null;
    if (selected) updateReviewPanel(selected);
    return;
  }
  const label = session.user?.name || session.user?.email || "signed in";
  if (!client) {
    control.innerHTML = `<span class="auth-label">${esc(label)}</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
    return;
  }
  client.setAuth(async () => fetchWorkosToken());
  // Claim a maintainer-seeded steward seat on first sign-in, if one is
  // waiting for this identity's email. No-ops harmlessly otherwise.
  try {
    await client.mutation(api.stewards.claimStewardSeat, {});
  } catch {
    // Seat claiming is best-effort; getMySteward below reflects the truth.
  }
  client.onUpdate(
    api.stewards.getMySteward,
    {},
    (steward: { displayLabel: string; role: string } | null) => {
      currentSteward = steward ? { displayLabel: steward.displayLabel, role: steward.role } : null;
      if (steward) {
        control.innerHTML = `<span class="auth-label auth-label-steward">${esc(steward.displayLabel)} · steward</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
      } else {
        control.innerHTML = `<span class="auth-label">${esc(label)} · not a steward</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
      }
      const selected = selectedKey ? rowCache.get(selectedKey) : null;
      if (selected) updateReviewPanel(selected);
    },
    () => {
      currentSteward = null;
      control.innerHTML = `<span class="auth-label">${esc(label)}</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
      const selected = selectedKey ? rowCache.get(selectedKey) : null;
      if (selected) updateReviewPanel(selected);
    },
  );
}

initStewardAuth(convexClient);
