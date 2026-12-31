// Address check for the Kenya 2027 register: is this link the confirmed
// campaign address? Compares hostnames only — never fetches, never renders the
// input back as a link. A "lookalike" verdict is a spelling comparison, not a
// fraud finding. See methodology §9.

export type CheckState = "empty" | "invalid" | "confirmed" | "unlisted" | "lookalike" | "revoked";

export interface AspirantSite {
  url: string;
  kind: string;
  basis: string;
  evidence?: { label: string; url: string };
  registryState?: "listed" | "revoked";
  revocation?: { date: string; reason: string; evidence?: { label: string; url: string } };
  payment?: Record<string, any>;
}

export interface Aspirant {
  name: string;
  party?: string;
  sites: AspirantSite[];
}

export interface ConfirmedMatch {
  aspirant: Aspirant;
  site: AspirantSite;
}

export interface LookalikeMatch extends ConfirmedMatch {
  domain: string;
  rule: "nested" | "suffix" | "hyphen" | "contains" | "typo";
}

export interface CheckResult {
  state: CheckState;
  host: string;
  punycode: boolean;
  matches: ConfirmedMatch[];
  lookalikeOf?: LookalikeMatch;
}

// Multi-label public suffixes we know about; anything else, the last label is
// the suffix and the label before it is the registrable name.
const MULTI_SUFFIXES = ["co.ke", "or.ke", "go.ke", "ne.ke", "ac.ke", "co.uk"];

function labelsOf(host: string): string[] {
  return host.split(".").filter(Boolean);
}

/** The label(s) a registrant chose, minus the suffix. "donations.x.com" → "donations.x"? No — registrable label is the one before the suffix. */
function registrableLabel(host: string): { label: string; suffix: string } {
  const labels = labelsOf(host);
  if (labels.length < 2) return { label: labels[0] ?? "", suffix: "" };
  const last2 = labels.slice(-2).join(".");
  if (MULTI_SUFFIXES.includes(last2) && labels.length >= 3) {
    return { label: labels[labels.length - 3], suffix: last2 };
  }
  return { label: labels[labels.length - 2], suffix: labels[labels.length - 1] };
}

/** Optimal string alignment (Damerau-Levenshtein, adjacent transposition once). */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + cost);
      }
    }
  }
  return d[m][n];
}

export function normalizeHost(raw: string): string {
  let host = raw.trim().toLowerCase().replace(/\.$/, "");
  if (host.startsWith("www.")) host = host.slice(4);
  return host;
}

function hostOf(url: string): string {
  try {
    return normalizeHost(new URL(url).hostname);
  } catch {
    return "";
  }
}

/** Parse one token as a web address; returns the host or "" when it is not one. */
function parseHostToken(token: string): string {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(token)
    ? token
    : /^[a-z][a-z0-9+.-]*:/i.test(token)
      ? token
      : `https://${token}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return "";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "";
  const host = normalizeHost(url.hostname);
  if (!host.includes(".")) return "";
  // The last label must look like a TLD — otherwise "e.g.", "i.e.",
  // "parl.2024-07-04" or a version number reads as a web address.
  const tld = host.split(".").pop() ?? "";
  if (!/^(xn--[a-z0-9-]+|[a-z]{2,})$/.test(tld)) return "";
  return host;
}

const TRIM_LEFT = /^[<("'\[\u201c\u2018]+/;
const TRIM_RIGHT = /[>),.;:!?"'\]\u201d\u2019]+$/;

/**
 * Pull up to `max` distinct hosts out of free text — a pasted message, a single
 * URL, or a bare domain. Bare email addresses are skipped; `scheme://` tokens go
 * through URL parsing so userinfo tricks resolve to the real host; trailing
 * punctuation is stripped. Hosts come back in message order, deduplicated.
 */
export function extractHosts(message: string, max = 5): string[] {
  const out: string[] = [];
  for (const raw of message.split(/\s+/)) {
    let token = raw.replace(TRIM_LEFT, "").replace(TRIM_RIGHT, "");
    if (!token) continue;
    const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(token);
    if (!hasScheme && token.includes("@")) continue; // bare email address
    const host = parseHostToken(token);
    if (!host || out.includes(host)) continue;
    out.push(host);
    if (out.length >= max) break;
  }
  return out;
}

function lookalike(host: string, domain: string): LookalikeMatch["rule"] | null {
  const hostLabels = labelsOf(host);
  const dLabels = labelsOf(domain);
  const { label: hLabel } = registrableLabel(host);
  const { label: dLabel } = registrableLabel(domain);

  // a. the confirmed domain appears as whole labels inside the host, but is
  //    not its suffix — davidmaraga.com.evil.com
  for (let i = 0; i + dLabels.length <= hostLabels.length; i++) {
    const end = i + dLabels.length;
    if (hostLabels.slice(i, end).join(".") === domain && end !== hostLabels.length) {
      return "nested";
    }
  }
  // b. same chosen name under a different suffix — davidmaraga.org, uda.co.ke
  if (hLabel === dLabel) return "suffix";
  // c. equal once hyphens are removed — david-maraga.com
  if (hLabel.replace(/-/g, "") === dLabel) return "hyphen";
  // d. the confirmed name sits inside a longer chosen name —
  //    davidmaraga2027.com, donate-davidmaraga.com
  if (dLabel.length >= 8 && hLabel.includes(dLabel)) return "contains";
  // e. a small edit away — davidmaragaa.com, davidmarga.com
  if (dLabel.length >= 6 && editDistance(hLabel, dLabel) <= 2) return "typo";
  return null;
}

/**
 * Check one hostname against the confirmed register. The host is already
 * expected to be normalised (lowercase, no trailing dot); `www.` is stripped.
 */
export function checkHost(host: string, aspirants: Aspirant[]): CheckResult {
  host = normalizeHost(host);
  const result: CheckResult = {
    state: "unlisted",
    host,
    punycode: labelsOf(host).some((l) => l.startsWith("xn--")),
    matches: [],
  };
  if (!host.includes(".")) {
    result.state = "invalid";
    return result;
  }

  let closest: LookalikeMatch | undefined;
  const revokedMatches: ConfirmedMatch[] = [];
  for (const aspirant of aspirants) {
    for (const site of aspirant.sites ?? []) {
      const domain = hostOf(site.url);
      if (!domain) continue;
      const revoked = site.registryState === "revoked" || Boolean(site.revocation);
      if (host === domain || host.endsWith(`.${domain}`)) {
        (revoked ? revokedMatches : result.matches).push({ aspirant, site });
        continue;
      }
      // A revoked address is evidence about the past, not a current reference
      // point for deciding what a lookalike is imitating.
      if (revoked) continue;
      const rule = lookalike(host, domain);
      if (rule && !closest) closest = { aspirant, site, domain, rule };
    }
  }
  if (result.matches.length) {
    result.state = "confirmed";
  } else if (revokedMatches.length) {
    result.state = "revoked";
    result.matches = revokedMatches;
  } else if (closest) {
    result.state = "lookalike";
    result.lookalikeOf = closest;
  }
  return result;
}

/**
 * Check a pasted message: extract hosts, produce one verdict each, sorted most
 * cautious first (lookalike, unlisted, confirmed). An input with no extractable
 * address yields a single "invalid" verdict; empty input yields [].
 */
export function checkMessage(message: string, aspirants: Aspirant[]): CheckResult[] {
  if (!message.trim()) return [];
  const hosts = extractHosts(message);
  if (!hosts.length) {
    return [{ state: "invalid", host: "", punycode: false, matches: [] }];
  }
  const order: Record<string, number> = { revoked: 0, lookalike: 1, unlisted: 2, confirmed: 3 };
  return hosts
    .map((h) => checkHost(h, aspirants))
    .sort((a, b) => (order[a.state] ?? 3) - (order[b.state] ?? 3));
}

/** Single-input convenience wrapper: "https://x/path" or bare "x". */
export function checkAddress(input: string, aspirants: Aspirant[]): CheckResult {
  const trimmed = input.trim();
  if (!trimmed) return { state: "empty", host: "", punycode: false, matches: [] };
  const host = parseHostToken(trimmed);
  if (!host) {
    return { state: "invalid", host: "", punycode: false, matches: [] };
  }
  return checkHost(host, aspirants);
}

// ── visual diff ──────────────────────────────────────────────────────────

export type DiffOp = "same" | "extra" | "missing";

export interface DiffRun {
  text: string;
  op: DiffOp;
}

export interface AlignedDiff {
  /** Runs covering every character of `a` in order. "extra" = in `a` only. */
  a: DiffRun[];
  /** Runs covering every character of `b` in order. "missing" = in `b` only. */
  b: DiffRun[];
}

/**
 * Align two strings by Levenshtein backtrace and return runs of matching and
 * differing characters, for showing "you got" vs "confirmed" side by side.
 * Substitutions appear as an "extra" run on `a` paired with a "missing" run on
 * `b`. Backtrace prefers substitute over delete+insert at equal cost so a
 * one-letter change lines up vertically rather than shifting everything.
 */
export function alignDiff(a: string, b: string): AlignedDiff {
  const m = a.length;
  const n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    }
  }

  const aOps: { ch: string; op: DiffOp }[] = [];
  const bOps: { ch: string; op: DiffOp }[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) {
      aOps.unshift({ ch: a[i - 1], op: "same" });
      bOps.unshift({ ch: b[j - 1], op: "same" });
      i--; j--;
    } else if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) {
      aOps.unshift({ ch: a[i - 1], op: "extra" });
      bOps.unshift({ ch: b[j - 1], op: "missing" });
      i--; j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      aOps.unshift({ ch: a[i - 1], op: "extra" });
      i--;
    } else {
      bOps.unshift({ ch: b[j - 1], op: "missing" });
      j--;
    }
  }

  const runs = (ops: { ch: string; op: DiffOp }[]): DiffRun[] => {
    const out: DiffRun[] = [];
    for (const { ch, op } of ops) {
      if (out.length && out[out.length - 1].op === op) out[out.length - 1].text += ch;
      else out.push({ text: ch, op });
    }
    return out;
  };
  return { a: runs(aOps), b: runs(bOps) };
}
