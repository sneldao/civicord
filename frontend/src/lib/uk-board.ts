/**
 * UK hub board layout policy — pure function mapping the visible tile set
 * to a gapless CSS grid. The hex map ("m") is always present on the left
 * half; the four right tiles reflow so every visible one fills the space.
 *
 * Per-region policy like kenya-board.ts (docs/experience.md §7): each hub
 * writes its own layout function under shared constraints (rectangular,
 * gapless, the artifact always present). Shared mechanics: hub-dock.ts.
 */

export interface TileVis {
  seat: boolean;
  audit: boolean;
  parties: boolean;
  find: boolean;
}

export const TILE_ORDER = ["seat", "audit", "parties", "find"] as const;
export type TileId = (typeof TILE_ORDER)[number];

const AREA_NAME: Record<TileId, string> = {
  seat: "s",
  audit: "a",
  parties: "p",
  find: "f",
};

/**
 * Board grid-template-areas rows (4 columns; map spans the left two).
 * Always rectangular, every cell filled, each tile's cells a rectangle.
 */
export function boardAreas(v: TileVis): string[] {
  // Always exactly 3 rows so the fixed 3-row grid has no empty bands.
  // Seat + audit share the top row when both are visible; parties and find
  // take the rows below, stretching to fill what is left.
  const rows: string[] = [];
  const top =
    v.seat && v.audit ? "s a"
    : v.seat ? "s s"
    : v.audit ? "a a"
    : null;
  const lower: string[] = [];
  if (v.parties) lower.push("p p");
  if (v.find) lower.push("f f");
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
    // parties on top (2 rows), find below — no seat/audit
    rows.push("m m p p", "m m p p", "m m f f");
  }
  return rows;
}

/** CSS-ready grid-template-areas value. */
export function boardTemplate(v: TileVis): string {
  return boardAreas(v)
    .map((r) => `"${r}"`)
    .join(" ");
}
