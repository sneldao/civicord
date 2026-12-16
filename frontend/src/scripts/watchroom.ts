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
  const rows = result.results.map(normalizeRow);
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
  try {
    const res = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
    if (res.ok) session = (await res.json()) as AuthSession;
  } catch {
    session = null;
  }
  if (!session || !session.authenticated) {
    renderSignedOut();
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
      if (steward) {
        control.innerHTML = `<span class="auth-label auth-label-steward">${esc(steward.displayLabel)} · steward</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
      } else {
        control.innerHTML = `<span class="auth-label">${esc(label)} · not a steward</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
      }
    },
    () => {
      control.innerHTML = `<span class="auth-label">${esc(label)}</span> <a class="auth-signout" href="/api/auth/logout">sign out</a>`;
    },
  );
}

initStewardAuth(convexClient);
