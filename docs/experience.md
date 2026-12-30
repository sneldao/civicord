# Experience canon — how Civicord surfaces are designed

**Status:** canonical from 2026-12-30 · **Reference implementation:** `/kenya`
**Companions:** [architecture.md](architecture.md) (data principles) ·
[cartography.md](cartography.md) (map language: *Ledger = text, Map = picture*)

This is the standard every user-facing surface is held to. It exists so that
new surfaces converge by construction rather than by review. When the practice
improves, change this document in the same commit as the implementation that
proves the improvement.

---

## 1. The test every surface must pass

A first-time visitor, given no explanation, is **inside the evidence within
one screen** — and can *do* something real before reading anything.

If a surface needs its introductory paragraph to be understood, the paragraph
is the problem. Show, don't explain.

## 2. The three species of surface

Not every page is the same animal. Consistency means shared principles and
grammar — not one layout everywhere.

| Species | Examples | What the canon means there |
|---|---|---|
| **Hub** — a region's living front door | `/kenya`, `/uk` | The full composition: tile board, artifact-as-interface, linked state |
| **Record** — one entity, documented | `/candidates/*`, `/constituencies/*` | Evidence language: ruled exhibits, serif figures, provenance adjacent to each fact. No board |
| **Utility** — a workbench for a job | `/browse`, `/steward`, `/watch` | Density, speed, the typographic language, honesty conventions. No collage |

## 3. Composition principles (hubs)

1. **The first screen is a composed artifact, not an introduction.**
2. **The visual artifact *is* the interface.** Tapping the map drives the
   page; it is never an illustration beside the controls.
3. **Tiles are linked, not stacked.** Selection in one tile updates the
   others. The page is a system, not a scroll.
4. **One tile = one figure or one action.** Detail lives one tap away
   (sheet, drawer, or record page).
5. **Evidence in context.** Sources, caveats and corroborating cases sit
   adjacent to the thing they support — never only in a drawer.
6. **User control with safe defaults.** Tiles can be hidden and the board
   reflows; but the untouched default must already be the best arrangement,
   because first-time visitors rearrange nothing.
7. **State is shareable.** County, lens, and check state live in the URL
   hash/query, so anything worth sending is a link.

## 4. Mobile is designed, not collapsed

- The artifact stays **pinned** while cards scroll beneath it; the arriving
  card drives what the artifact shows. Native scroll only — never hijack
  the thumb.
- A slim jump bar replaces desktop's toggles; hidden-tile state is ignored
  on small screens.
- The artifact releases when a text field is focused (keyboard) or the
  viewport is short.

## 5. Visual grammar — reuse, don't reinvent

Inventory (each has exactly one implementation — see §7):

- **Ruled tiles** with a tracked small-caps **kicker** label.
- **Serif figures**, large, tabular — the number leads, the caption follows.
- **Halftone / pointillist encodes** for jurisdictions and populations
  (cartography.md); red always means the same thing within a page.
- **Exhibit rows** — ruled, left-accented, for corroborating cases and fraud
  evidence.
- **Fork diagrams** for one group splitting into outcomes — drawn, animated
  once, never decorative.
- **Hex/dot registers** — one shape per entity, equal weight, alphabetical
  or geographic order unless evidence justifies otherwise.

If none of these fit, the surface is probably a new species — update this
document, don't freestyle.

## 6. Honesty invariants (non-negotiable)

- Observations, not verdicts. Availability evidence is never intent evidence.
- Every number traceable; provenance adjacent to the fact it supports.
- Approximations labelled approximate; projections labelled with whose they are.
- No causal implication from juxtaposition (the margin/non-voter pair states
  two facts; it never claims one would have changed the other).
- Nothing the page cannot support: no forecasts without a stated model, no
  colouring by candidate where geography invites bloc reading.

## 7. The kit — canonical implementations

**Shared mechanics** (species-agnostic, exactly one implementation each):

- Tile dock — toggle/persist/reflow: `frontend/src/lib/hub-dock.ts`
- Mobile pinned-artifact + jump-bar behaviour: `frontend/src/lib/hub-mobile.ts`

**Per-region policy** (each hub writes its own, under shared constraints —
rectangular, gapless, the artifact always present):

- Board layout policy — tile visibility → grid areas:
  `frontend/src/lib/<region>-board.ts` (reference: `kenya-board.ts`, tested)

**Styles** (in migration — target state):

- Board + tile + kicker + lens + exhibit + stat styles live in `global.css`
  under unprefixed canonical class names (`hub-tile`, `hub-kicker`, …);
  region-specific variants keep their region prefix (`ke-tile-county`).
  Reference implementation `/kenya` currently carries these as `ke-` classes
  in-page; the rename is part of its extraction and lands before `/uk`.

**Patterns** (no shared code, one shape):

- Map primitives: cartography.md + the region's own map module
- Static thumbnails for region cards: `HexThumb`, `KenyaThumb` pattern —
  real encode, coarsened, no interactivity

## 8. Universal invariants (every surface, every species)

- Useful with JS disabled; readable with reduced motion.
- Canvas artifacts carry `role="img"`, an aria label, and a reachable
  equivalent (table/list).
- Interactive state changes are announced (`aria-live`/`aria-pressed`).
- **Word budgets**: first mobile screen ≤ 35 words excluding chrome; hub
  boards ≤ ~130 visible words excluding names and tables. If a word doesn't
  earn its place it goes.
- Zero horizontal overflow at 360/390/1024/1280/1440. No tile ever clips
  or scrolls internally.
- Verification is remote-first (Daytona): build, tests, link check, and
  browser assertions at the five widths, with screenshots a human actually
  inspects. No deploy without explicit approval.

## 9. Migration ledger

| Surface | Species | Status |
|---|---|---|
| `/kenya` | hub | reference implementation |
| `/uk` | hub | pre-migration (long-scroll idiom; duplicates homepage audit anatomy) |
| `/` | routing layer | close; slims further once `/uk` carries its evidence |
| `/candidates/*`, `/constituencies/*` | record | pre-migration |
| `/browse`, `/steward`, `/watch`, `/morning` | utility | assess after hubs |
