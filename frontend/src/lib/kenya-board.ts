/**
 * Kenya's board layout policy — pure function mapping the visible tile set
 * to a gapless CSS grid. The map ("m") is always present on the left half;
 * the four right tiles reflow so every visible one fills the space.
 *
 * This is per-region policy, not shared canon: each hub surface writes its
 * own layout function under the same constraints (rectangular, gapless, the
 * artifact always present — docs/experience.md). The shared mechanics that
 * consume it live in hub-dock.ts.
 */

export interface TileVis {
  county: boolean;
  register: boolean;
  check: boolean;
  aspirants: boolean;
}

export const TILE_ORDER = ["county", "register", "check", "aspirants"] as const;
export type TileId = (typeof TILE_ORDER)[number];

const AREA_NAME: Record<TileId, string> = {
  county: "c",
  register: "r",
  check: "k",
  aspirants: "a",
};

/**
 * Board grid-template-areas rows (4 columns; map spans the left two).
 * Always rectangular, every cell filled, each tile's cells a rectangle.
 */
export function boardAreas(v: TileVis): string[] {
  // Always exactly 3 rows so the fixed 3-row grid has no empty bands.
  // County + register share the top row when both are visible; check and
  // aspirants take the rows below, stretching to fill what is left.
  const rows: string[] = [];
  const top =
    v.county && v.register ? "c r"
    : v.county ? "c c"
    : v.register ? "r r"
    : null;
  const lower: string[] = [];
  if (v.check) lower.push("k k");
  if (v.aspirants) lower.push("a a");
  if (top) rows.push(`m m ${top}`);
  if (lower.length === 0) {
    const fill = top ? `m m ${top}` : "m m m m";
    while (rows.length < 3) rows.push(fill);
  } else if (rows.length) {
    while (rows.length < 3) {
      const band = lower.length === 1 ? lower[0] : lower[rows.length - 1];
      rows.push(`m m ${band}`);
    }
  } else if (lower.length === 1) {
    while (rows.length < 3) rows.push(`m m ${lower[0]}`);
  } else {
    // check on top (2 rows), aspirants below — no county/register
    rows.push("m m k k", "m m k k", "m m a a");
  }
  return rows;
}

/** CSS-ready grid-template-areas value. */
export function boardTemplate(v: TileVis): string {
  return boardAreas(v)
    .map((r) => `"${r}"`)
    .join(" ");
}
