# Experience canon — how Civicord surfaces are designed

**Status:** canonical from 2026-12-30 · **Reference implementation:** `/kenya`
**Companions:** [architecture.md](architecture.md) (data principles) ·
[cartography.md](cartography.md) (map language: *Archive = text, Map = picture*)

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
  `frontend/src/lib/<region>-board.ts` (references: `kenya-board.ts`,
  `uk-board.ts`, both tested)

**Styles**:

- Board + tile + kicker + dock + jumpbar styles live in `global.css` under
  unprefixed canonical class names (`hub-board`, `hub-tile`, `hub-kicker`,
  `hub-dock`, `hub-dock-chip`, `hub-jumpbar`); region-specific variants keep
  their region prefix (`ke-tile-county`). A hub tile's markup pairs them:
  `class="hub-tile ke-tile-county"`.
- Grid-area assignment and layout sizing are per-region policy and stay in
  the region page (the canonical default areas live next to the layout
  function they mirror).
- Lens chips, exhibit rows and the pinned artifact tile (`.ke-tile-map`,
  `.ke-lens`, `.ke-fraud`) are still regional in `/kenya`. The `/uk` pilot
  (2026-12-30) is the second hub consumer: its pinned artifact
  (`.uk-tile-map` inside `HalftoneHexMap`, sticky at 48svh on phones, static
  in the board at desktop) and exhibit rows (`.uk-exhibits`) deliberately
  mirror the Kenya shapes under a region prefix. Promotion to `hub-*` names
  waits for the third consumer or a records-species need — two consumers
  proved the shape, but renaming both in one pass would have churned
  Kenya's pixel-verified styles for no user gain.
- Hub-mode hex map: `HalftoneHexMap` accepts a `hub` prop — a tap dispatches
  `civicord:uk-seat` and selects in place instead of opening the peek sheet
  or navigating. Off by default; `/browse` keeps its peek behaviour. This is
  the §3.2 "artifact is the interface" pattern for SVG registers.

**Cascade warning (learned the hard way):** Astro page styles are scoped,
and the scope attribute adds specificity — so a regional rule in a page
always beats an unscoped grammar rule in `global.css` at equal specificity,
regardless of order. Two consequences: regional overrides of grammar must
be *intentional* (they will win), and breakpoint-specific declarations on
regional tiles must be media-scoped rather than relying on later rules to
override them — the original order-dependent layering does not survive the
move. `kenya.astro`'s artifact tile shows the pattern.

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
- Verification is browser-first: build, tests, link check, and browser
  assertions at the five widths, with screenshots a human actually
  inspects. Remote (Daytona) by default; local Chrome with equivalent
  assertions is acceptable when disclosed in the commit (done for the
  `/uk` pilot and records passes, 2026-12-30). Deployment is manual
  (`wrangler pages deploy`, see ops.md) and needs explicit approval —
  a push to `main` is not a deploy.

## 9. Wayfinding, vocabulary and audience separation

Public wayfinding uses one stable vocabulary. The persistent public
navigation is **Archive**, **Findings**, **Changes**, **Corrections**,
**Methodology** and **About**; mobile essentials are **Archive**, **Findings**,
**Changes**, **Correct** and **Jump**. Internal names such as `ledger.json`,
Morning Ledger, Watchroom or `filter_ledger` may remain accurate product/API
names, but they do not compete with those labels as primary navigation.

- `aria-current="page"` marks exact destinations; `aria-current="location"`
  may mark the parent section for record, cohort, constituency and review
  journeys.
- Headings orient the reader in plain language. A striking statistic may be
  visual emphasis, but the semantic heading must still say what the page is.
- Corrections are audience-separated: `/correct` is the neutral public path,
  `/claim` is specifically for candidates and agents, and `/review` presents
  the public queue and decisions before maintainer tooling. Reviewer token
  and operational instructions belong inside a maintainer disclosure.
- Action labels must not overpromise. Browser-local storage is “Save on
  device”, not Follow; queued requests are correction or claim requests, not
  edits; accepted corrections are applied later by a maintainer.
- Records put public meaning before operational machinery: before/after or
  source evidence and correction actions come before refresh diagnostics,
  autopsy, provenance and agent tooling. Secondary actions belong in overflow.
- Utilities disclose complexity progressively: the archive exposes search and
  the primary status filter first, while comparison, refresh and party filters
  live behind a clearly labelled advanced control. Deep links may reopen that
  control when they need it.
- Evidence artefacts keep their caveats attached when they travel: evidence
  packs copy source dates, states, digests and limits together; RSS feeds say
  they republish public snapshots rather than monitor live; Kenya payment
  outcomes separate address provenance from payment authorisation and carry
  the recipient-confirmation warning in English and Kiswahili.

## 10. Migration ledger

| Surface | Species | Status |
|---|---|---|
| `/kenya` | hub | reference implementation — mechanics + board grammar extracted |
| `/uk` | hub | pilot migration done 2026-12-30 — hex-board with linked seat state (tap → seat tile + party rows + `#seat=` hash), audit anatomy + fork + exhibits in context, dock/jumpbar from the shared kit (`uk-board.ts`); homepage duplication resolved in favour of the hub |
| `/` | routing layer | audit anatomy slimmed to a pointer strip at `/uk`; 2026-12-30 restructure — hero instrument panel removed (it competed with the exhibit for the first screen and duplicated hub figures), exhibit is now the first-screen artifact at every width, numbers+caveat live in a one-line `.audit-strip` under it, December refresh detail moved to `/steward`; 2026-12-31 broadsheet rebuild — slim nav masthead, 55:45 headline/search first screen ending in a ruled two-excerpt exhibit (`verifiedExhibit`, reviewed person-keyed selection), three serif figures with the unreachable-address caveat, four numbered task rows, trust line, collections last; dead door/persona/strip rules removed from `global.css`; deployed `1dc326ea` 2026-12-31 |
| `/candidates/*`, `/constituencies/*` | record | migrated 2026-12-30 — species kicker in the head, serif `.record-figure` (share responding at audit), `.record-prov` provenance line on every entry (scrape + audit date + "not a live check") adjacent to its facts; verdict/entry status accents were already canonical. Also fixed a latent record bug: claim-pair columns blew past a 390px viewport (`.pair` now `minmax(0,…)` with `overflow-wrap:anywhere` on `.pair-side`) |
| `/browse`, `/steward`, `/watch`, `/morning` | utility | assessed + aligned 2026-12-30 — no collage added (canon §2). Browse/steward gained the species kicker (`Utility · …`); watch/morning kickers prefixed `Utility ·`. All four already carried the honesty conventions (responding≠survived / operational-fetch caveats) adjacent to their data; density and workbench behaviour unchanged |
| Cross-cutting wayfinding and corrections | cross-cutting | coherence pass 2026-12-31 — persistent `PublicNav` and mobile essentials use the public vocabulary; `/correct` added as the audience-neutral correction guide; `/review` separates public transparency from maintainer sign-in; candidate records reorder evidence/correction before operational diagnostics and move secondary actions into overflow; Browse exposes search/status first with advanced filters collapsed; Kenya opens with campaign-link checking and UK uses a semantic findings heading; deployed `3e2c3a32` 2026-12-31 |
| Public evidence tasks | cross-cutting | roadmap batch 2026-12-31 — record evidence packs, account-free RSS evidence feeds, election-window capture calendar, versioned research releases, Kenya payment-aware warnings/revocation semantics, correction-resolution visibility and Watchroom public triage memory; implementation verified locally/remotely before deployment, with Convex production steward writes still gated on backend redeploy/auth |

**Deployed 2026-12-30** — Cloudflare Pages `86c80889.civicord.pages.dev`
(commits `96c4d85` + `256ebde`); live-verified markers on `/uk`, candidate
and seat records, `/browse`, `/morning`, `/kenya`. Landing restructure
followed same day (`2439ce9`, Pages `2e3f30dd`), then polish
(`021d198`, Pages `c1650331`): exhibit is the first-screen artifact at
every width, 31 pre-exhibit words on mobile, persona routing
de-duplicated (candidates → `/claim`).
Deploy records in [ops.md](ops.md). The program is complete: extraction →
pilot hub → homepage slimming → records → utilities → landing, each
independently shipped.
