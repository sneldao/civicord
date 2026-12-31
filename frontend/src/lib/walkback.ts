// One reviewed exhibit from the claim-diff snapshot: a fixed, hand-checked
// selection keyed by person ID, source URL, capture period, check date and
// exact excerpts. Selection is never derived from a ranking of scraped text
// and wording is never synthesised.

export interface WalkbackClaim {
  text?: string;
  topics?: string[];
}

export interface WalkbackRow {
  name?: string;
  url?: string;
  checked_at?: string;
  scope_note?: string;
  deleted?: WalkbackClaim[];
  added?: WalkbackClaim[];
  deleted_count?: number;
  added_count?: number;
}

export interface WalkbackPerson {
  id: string;
  changeSignal?: string;
  websites?: Array<{
    parties?: string[];
    posts?: string[];
    audit?: { statusClass?: string; redirected?: boolean; nameFound?: boolean | null } | null;
  }>;
}

export type WalkbackFate = "gone" | "repurposed" | "redirected" | "live";

export interface WalkbackLead {
  personId: string;
  name: string;
  text: string;
  url: string;
  checkedAt: string;
  scopeNote: string;
  party: string;
  seat: string;
  topics: string[];
  fate: WalkbackFate;
  afterText: string;
}

export function scopeExplanation(scopeNote: string): string {
  if (scopeNote === "april site-wide vs recrawl homepage") {
    return "The April text covers the whole scraped site; the later text is one homepage fetch. A sentence can be missing from that homepage and still exist on another page.";
  }
  return scopeNote;
}

const PLEDGE =
  /\b(as your (mp|candidate|member)|if elected|i will|i’ll|i pledge|pledge to|promise to)\b/i;
const NAV =
  /^(top of page|read more|my experience|about me|about |welcome|skip to|cookie|privacy|home |search this site|embedded files)\b/i;

export function isReadableWalkback(text: string): boolean {
  const t = text.trim();
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length < 18 || words.length > 55) return false;
  if (t.length >= 290) return false;
  if (!/[.!?]["’”]?$/.test(t)) return false;
  if (NAV.test(t)) return false;
  if (!/^[\p{Lu}“"']/u.test(t)) return false;
  return true;
}

function partySeat(person: WalkbackPerson | undefined): { party: string; seat: string } {
  const parties = [...new Set((person?.websites ?? []).flatMap((w) => w.parties ?? []))];
  const seats = [...new Set((person?.websites ?? []).flatMap((w) => w.posts ?? []))];
  return {
    party: parties.length === 1 ? parties[0] : "",
    seat: seats.length === 1 ? seats[0] : "",
  };
}

function fateOf(person: WalkbackPerson | undefined): WalkbackFate {
  const sites = person?.websites ?? [];
  const site = sites.length === 1 ? sites[0] : undefined;
  const status = site?.audit?.statusClass;
  if (person?.changeSignal === "gone" || (status && status !== "live")) return "gone";
  if (person?.changeSignal === "repurposed_suspect") return "repurposed";
  if (person?.changeSignal === "redirected" || site?.audit?.redirected) return "redirected";
  return "live";
}

// A short, self-explanatory added text can stand in for the "after" panel —
// e.g. a default server page where the campaign site used to be.
function pickAfterText(row: WalkbackRow): string {
  for (const claim of row.added ?? []) {
    const t = String(claim.text ?? "").trim().replace(/\s+/g, " ");
    if (t.length >= 12 && t.length <= 160 && /^[\p{L}\p{N}“"']/u.test(t)) return t;
  }
  return "";
}

interface Hit extends WalkbackLead {
  fateRank: number;
  tier: number;
}

// Discovery-only candidate lead used by seat-level explanatory surfaces. It
// is not editorially verified and must not be promoted as a homepage exhibit;
// use verifiedExhibit there instead.
export function pickLeadWalkback(
  claimDiffs: { byPerson?: Record<string, WalkbackRow> } | null | undefined,
  people: WalkbackPerson[],
): WalkbackLead | null {
  const byPerson = claimDiffs?.byPerson ?? {};
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const hits: Hit[] = [];

  for (const [personId, row] of Object.entries(byPerson)) {
    const person = peopleById.get(personId);
    const { party, seat } = partySeat(person);
    const fate = fateOf(person);
    // Structural disappearances (dead or repurposed domains) outrank
    // sentence-level ones — the record speaks for itself without a caveat.
    const fateRank = fate === "gone" || fate === "repurposed" ? 0 : 1;
    for (const claim of row.deleted ?? []) {
      const text = String(claim.text ?? "").trim();
      if (!text || !isReadableWalkback(text)) continue;
      const topics = (claim.topics ?? []).filter(Boolean);
      const pledged = PLEDGE.test(text);
      if (!pledged && topics.length === 0) continue;
      hits.push({
        fateRank,
        tier: pledged && topics.length > 0 ? 0 : pledged ? 1 : 2,
        personId,
        name: row.name || personId,
        text,
        url: row.url || "",
        checkedAt: row.checked_at || "",
        scopeNote: row.scope_note || "",
        party,
        seat,
        topics,
        fate,
        afterText: pickAfterText(row),
      });
    }
  }

  hits.sort(
    (a, b) =>
      a.fateRank - b.fateRank ||
      a.tier - b.tier ||
      Number(a.personId) - Number(b.personId) ||
      a.text.localeCompare(b.text),
  );
  if (!hits.length) return null;
  const { fateRank: _fateRank, tier: _tier, ...lead } = hits[0];
  return lead;
}

export const reviewedExhibit = {
  personId: "41763",
  name: "Georgia Gould",
  url: "https://georgiagould.co.uk",
  party: "Labour Party",
  seat: "Queen's Park and Maida Vale",
  election: "parl.2024-07-04",
  captured: "April 2025",
  checkedAt: "2026-09-21",
  scopeNote: "april site-wide vs recrawl homepage",
  text: "If elected I will be a community MP, working every day to make sure the residents of Queen's Park and Maida Vale are seeing change - more teachers in schools, more opportunities for young people, more homes local people can afford, safer streets and reduced NHS waiting times.",
  afterText:
    "Being your Member of Parliament is a huge responsibility and I will work tirelessly every day to live up to that.",
} as const;

type ExhibitPerson = {
  id: string;
  name: string;
  websites: { url: string; elections: string[]; posts: string[]; parties: string[] }[];
};

// Returns the reviewed exhibit only when the committed diffs and roster still
// agree with every reviewed field; null otherwise, so callers can fall back
// to a neutral archive link rather than show an unverified quote.
export function verifiedExhibit(
  diffs: { byPerson?: Record<string, WalkbackRow> },
  people: ExhibitPerson[],
): typeof reviewedExhibit | null {
  const e = reviewedExhibit;
  const row = diffs.byPerson?.[e.personId];
  const owners = people.filter((p) => p.websites.some((w) => w.url === e.url));
  const person = owners[0];
  const matches = person?.websites.filter((w) => w.url === e.url) ?? [];
  const site = matches[0];
  const only = (values: string[] | undefined, expected: string) =>
    values?.length === 1 && values[0] === expected;
  if (
    owners.length !== 1 ||
    person.id !== e.personId ||
    person.name !== e.name ||
    matches.length !== 1 ||
    !only(site.elections, e.election) ||
    !only(site.posts, e.seat) ||
    !only(site.parties, e.party) ||
    row?.name !== e.name ||
    row.url !== e.url ||
    row.checked_at !== e.checkedAt ||
    row.scope_note !== e.scopeNote ||
    !row.deleted?.some((q) => q.text === e.text) ||
    !row.added?.some((q) => q.text === e.afterText)
  ) {
    return null;
  }
  return e;
}
