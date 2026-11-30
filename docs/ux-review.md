# Civicord UX review — all pages and interfaces (2026-11-30)

Deep read of all 19 routes (`frontend/src/pages`) and the 17 shared components,
against performance, speed, delight, intuitiveness, and trust. Each finding has
a concrete fix. Phased plan at the bottom. Related: `docs/stakeholder-usability.md`
(personas, §5 metrics, §7 perf backlog), `docs/persona-recipes.md`.

Method: read every route's template + client script + empty/failure states;
checked markers against `scripts/smoke.mjs`; measured `dist/` byte weights.

## Overall verdict

The architecture is right: static-first, tiny JS (~60KB), system fonts, no raster
images, viewport prefetch, single-`h1` pages, skip links everywhere, `noindex`
on 404/review, and trust copy at every caveat. The remaining work is
completeness and consistency, not direction. Biggest risks are small:
stale time language, a few unstandardized footers, and two places where the
no-JS/degraded story is weaker than the JS story.

## A. Cross-cutting findings

- [x] **A1. Footers still differ in 4 places (done 2026-11-30).** Standard (Home · Ledger · Digest ·
  Methodology) is on records, seats, reply, review, themes, journalists. NOT on:
  `methodology` ("Civicord record · data…"), `cohorts/[status]` ("Civicord record ·
  github"), `uk` (customData/Methodology/Home — decent but off-pattern), `404`
  (Methodology/Source only). Roll the standard footer everywhere; keep the
  page-specific bit (e.g. seat name, audit date) as a prefix.
- [x] **A2. Three searches, no signposting (done 2026-11-30** — hint lines under both hero searches; fixed `farrage` typo in ledger placeholder). Hero search (exact constituency-name
  → seat, else `browse?q=`), ledger filterbar (faceted), ⌘K palette (everything +
  actions). Each is good; first-timers can't tell which to use. One line of
  placeholder/microcopy each: hero = "name a place or person", palette already
  says what it covers, filterbar = "filter what you see".
- [x] **A3. Persona doors cover 3 of 6 (done 2026-11-30** — added public/candidate/campaigner doors; dropped the duplicating also-links). Homepage doors: steward, journalist,
  researcher. Recipes also promise candidate, campaigner, public. The campaigner
  door exists implicitly (seat campaign lens); the candidate door is the record
  claim flow; the public has the Exhibit. Add the missing doors or a "start
  here" chooser — otherwise recipes advertise paths the homepage doesn't offer.
  (Also: homepage "also-links" duplicates the steward/journalist doors; drop it
  once doors are complete.)
- [ ] **A4. Two correction paths coexist.** Reply page (GitHub issue) vs record
  form (→ review queue). Copy now cross-links them (fixed 2026-11-30), but two
  doors to one room will keep confusing candidates. Long term: pick one primary;
  short term the bandage holds.
- [ ] **A5. Follow overpromises its name.** No account, no email, no notification —
  the copy is honest, but "follow" implies "tell me". Rename to Track/Watchlist,
  or add the steward nudge on follow (ExitMeter gives us the hook: after N
  follows, "see them change on your digest").
- [x] **A6. Table headers need `scope="col"` in 3 places (done 2026-11-30** — themes, methodology, cohorts). Done on browse + record
  evidence + seat lens. Missing: `themes`, `methodology` (status table),
  `cohorts/[status]` (destinations table). Five-minute sweep.
- [x] **A7. Time language rots (done 2026-11-30** — pinned September 2026 everywhere; steward already computes relative age). `/uk` lede says "audited 17 months later";
  "7 September 2026" is hardcoded in browse/steward/journalists ledes while
  `AUDIT_LABEL`/`CHECKED_AT` constants exist. Compute relative age (steward
  already does `audit-age` client-side — reuse the pattern) or pin the date.
- [ ] **A8. Degraded browse is silent.** If `/ledger.json` fails, 50 SSR rows
  remain and filters silently cover 50. Add one muted line on fetch failure
  ("full ledger didn't load — retry") so the failure is visible, not wrong.
- [ ] **A9. Records have no share image.** Seats have per-seat OG SVGs; records
  ship `og:title/description` only. Social unfurls go imageless. Options: generic
  record OG card, or reuse the seat hex thumb per record's constituency.
- [ ] **A10. Review empty state is a dead end.** "The queue is empty." with no next
  action (decisions log hides when empty too). Add: methodology link + "file a
  test correction from any record" pointer so the state teaches the loop.
- [x] **A11. No data-partner intake spec (done 2026-11-30** — methodology §8 `Reuse this for another democracy` + data-partner homepage door; region cards link `#reuse`). "Your democracy" cards say "bring a
  roster + a crawl" but methodology never states the exact intake (roster IDs +
  URLs + audit pass = a Civicord). One subsection turns admirers into pipelines.

## B. Page-by-page notes

### `/` (home) — strong, two trims
Done well: verdict-first Exhibit with real quote, instrument with caveat,
anatomy with redirect-fork honesty, doors, regions as pipeline pitch.
- [ ] B1. "Also links" duplicates two doors — remove when A3 lands.
- [ ] B2. Homepage carries the 650-option constituency datalist (~36KB) for a
  search that exact-matches then falls back to browse. Keep — it's the right
  tradeoff — but note it in the weight budget (§7).

### `/uk` — the best orientation page; keep as the model
Region picker, decay line, cohort cards with shares, party board (click →
filtered ledger), 5-step "how the record is made" in `<details>`, infra strip
with verify links. Exemplary. Only A7 (time language) applies.

### `/browse` — fixed weight, needs the two robustness items
Page-1 SSR + `/ledger.json` hydration + noscript note (2026-11-30). Filters,
pagination, URL sync, highlight, legend, banner, noresults+suggest, copy-link,
random, keyboard, map-clicks, popstate all preserved and parity-checked.
- [ ] B3. A8 (fetch-failure notice).
- [ ] B4. `?change=gone` / `?change=repurposed_suspect` deeplinks validated
  against `CHANGE_LABELS` — journalists links are correct, no fix needed.

### `/steward` — best trust page; weight deferred deliberately
Groups-by-action + CSV/table export + caveats + FollowingPanel + ExitMeter
tally. DOM is the export source, so JSON-hydration waits for an
export-from-JSON change (see §7). No other notes.

### `/journalists` — excellent tip-line; one gap
Leads + counts match the ledger (same derivations), worked examples (Furness,
redirect cluster), "stand behind your citation" section. Gap:
- [x] B5. No "recently accepted corrections" proof (done 2026-11-30 —
  `Recently decided` strip hydrates the 3 latest public decisions client-side,
  hides on empty/fail).

### `/themes` — honest, needs scope attrs + a door
Caveats `<details>`, worked-example link, method link to `claimdiff.py`. Needs
A6. Discovery is weak: only linked from journalists context-line — fine for now.

### `/candidates/[id]` — the flagship; nearly there
Verdict banner + gone next-actions, autopsy flow, compare line, seat context,
evidence (collapsed specimens), claims pairs, claim + correction forms with
honeypot + local queue, review-status strip, prev/next loop, AgentView,
methodology links at caveats. Notes:
- [ ] B6. Evidence `<details class="specimens">` is good; the Wayback
  significance line could link its archive inline (currently only in reply
  context) — check before adding, may already exist via contentDiff block.
- [ ] B7. Prev/next loop is by id order (arbitrary). "More from this seat/party"
  links would beat id-adjacent wandering. P2.

### `/candidates/[id]/reply` — fixed contradiction, keep
What-happens-next steps + queue link added 2026-11-30. The GitHub-issue path
vs on-site queue choice stands (see A4).

### `/review` — clear; needs A10 + triage honesty
Lede, token gating, decisions log, post-acceptance note all correct. No SLA or
owner is named — correct not to invent one, but "a maintainer" should resolve
to a link (repo people / contact) so filers know who "a maintainer" is.
- [x] B8. Name the triage path (done 2026-11-30 — review lede points questions
  at the GitHub repo).

### `/constituencies/[slug]` — the model record-adjacent page
Dossier + story beats (2 + collapsed rest) + hex thumb + campaign lens +
pledge losses + curl exits + entries + follow/copy/filter actions + AgentView.
- [ ] B9. No PeekSheet — correct (no map on the page), no fix.
- [x] B10. Empty seats (done 2026-11-30 — intake spec now exists, so empty
  seats point at `/methodology#reuse`).

### `/cohorts/[status]` — thin but honest; needs footer + scope
Blurb per cohort, destinations table (redirected), ledger deeplink. Needs A1
(footer), A6 (scope). Otherwise fine as a bridge page.

### `/methodology` — the trust anchor; two gaps
Source → audit → ENS → permanence → limits → verified/not → reproduce. Superb
calibration ("Sepolia is rehearsal data"). Needs A1 (footer). Gaps:
- [ ] B11. No intake spec for new regions (see A11).
- [x] B12. Correction-queue paragraph (done 2026-11-30 — links the live queue
  and decisions log).

### `/404` — good bones, thin footer
No-dead-end actions (UK, ledger, home + ⌘K hint). Needs A1 footer only.

### API/JSON/agent surfaces — coherent, one discovery gap
`ledger.json` (new), `follow-index.json`, per-record/seat/summary JSON,
`search-index.json`, Subgraph, gateway, `llms.txt`/`openapi.yaml`/`robots`/
sitemap, AgentView (seat + candidate), WebMCP (progressive, self-hosted
polyfill, read-only). No `/mcp` route exists and nothing links to one —
docs mention it; either build the page or drop the mention.
- [x] B13. Decide `/mcp` (done 2026-11-30 — no site route was ever linked; the
  docs phrases meant the gateway's `/mcp`, now worded that way).

## C. Component notes (all 17 reviewed)

Palette, peek sheet (progressive disclosure done right, same-JSON-as-API),
follow (honest localStorage copy), ExitMeter (device-only counts), motion libs
(all reduced-motion aware), halftone map (roving tabindex, double-encoded
colour+dots), autopsy flow, claim pairs, correction/claim forms (honeypot,
local queue, textContent-only rendering), AgentView, WebMCP, CommandPalette
(lazy 150KB index — good), ScrollReveal/EvidenceMotion/EvidenceContext
(external-research grounding), HexThumb, TapeoutMirror (single-seat special —
fine), FollowingPanel. No changes proposed except via the page items above.

## D. Phased plan

**Phase 1 — consistency (done 2026-11-30):** A1 footers, A6 scopes, A7 time language, A2 search microcopy, A3 doors + B1 also-links removal.
**Phase 2 — self-serve story (done 2026-11-30):** data-partner door, A11 intake
spec, B5/B12 loop-proof, B8 triage link, B10 empty-seat pointer, B13 `/mcp`
wording.
**Phase 3 — delight + reach (done 2026-11-30):** A5 follow nudge (one gentle
per-session pointer to the digest), A9 record OG images (seat hex when the
record has a seat), B7 contextual prev/next (seat + party links beside the
ledger link), B6 archive check (already inline — no change), A10 review empty
state (methodology + ledger exits), B3 browse fetch-failure notice in the
count line.
**Deferred (recorded, not forgotten):** steward JSON-hydration (needs
export-from-JSON), map data-attr diet (~80KB), anatomy-bar draw-on-scroll.
