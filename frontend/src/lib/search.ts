/**
 * Ledger search: substring matches win whenever any exist — a name typed into
 * the box should not return hundreds of rows that merely contain the same
 * letters in order. Ranked name-first; the fuzzy subsequence fallback runs only
 * when nothing contains the query literally, and only against candidate names —
 * a subsequence across a whole haystack is noise, not a match.
 */

export function fuzzyMatch(hay: string, needle: string): boolean {
  if (hay.includes(needle)) return true;
  if (needle.length > 40) return false;
  let j = 0;
  for (let i = 0; i < hay.length && j < needle.length; i++) {
    if (hay[i] === needle[j]) j++;
  }
  return j === needle.length;
}

export interface QueryResult<T> {
  rows: T[];
  /** True when `rows` came from the name-subsequence fallback, not real matches. */
  fallback: boolean;
}

/**
 * Filter `rows` by `needle`. `get` returns the row's candidate name and its
 * already-lowercased searchable text. Substring hits are returned sorted
 * name-first (stable otherwise); if there are none, rows whose candidate NAME
 * matches the needle as a subsequence are returned flagged `fallback` so the
 * caller can label them honestly.
 */
export function filterByQuery<T>(
  rows: T[],
  get: (row: T) => { name: string; haystack: string },
  needle: string
): QueryResult<T> {
  const n = needle.trim().toLowerCase();
  if (!n) return { rows, fallback: false };

  const hits: { row: T; rank: number }[] = [];
  for (const row of rows) {
    const { name, haystack } = get(row);
    const rank = name.toLowerCase().includes(n)
      ? 0
      : haystack.includes(n)
        ? 1
        : -1;
    if (rank >= 0) hits.push({ row, rank });
  }
  if (hits.length) {
    return { rows: hits.sort((a, b) => a.rank - b.rank).map((h) => h.row), fallback: false };
  }
  const fuzz = rows.filter((row) => fuzzyMatch(get(row).name.toLowerCase(), n));
  return { rows: fuzz, fallback: fuzz.length > 0 };
}
