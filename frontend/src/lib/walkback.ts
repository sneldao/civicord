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

export function scopeExplanation(scopeNote: string): string {
  if (scopeNote === "april site-wide vs recrawl homepage") {
    return "The April text covers the whole scraped site; the later text is one homepage fetch. A sentence can be missing from that homepage and still exist on another page.";
  }
  return scopeNote;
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
