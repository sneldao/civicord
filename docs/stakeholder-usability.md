# Stakeholder usability — making Civicord easy to use, understand, and derive value from

**Status:** proposal, 2026-11-30. North star: `docs/personas.md`.
**Question it answers:** why would different people find Civicord useful, and how easy do we make it for them?

## 1. The problem

Civicord is one public record served through four systems: Python pipeline → static Astro site → MCP/subgraph → Bazantic x402 gateway. Power users love that. Everyone else bounces because they have to understand the architecture to get value.

Flip it: **one idea per door, immediate payoff at each door, power tools hidden behind.**

Lowest-effort entry must give immediate value. It already mostly does (`civicord.pages.dev` → search seat → see live/gone/redirected). This doc makes that deliberate and extends it per persona.

## 2. Design principles

1. **Progressive disclosure.** Browse trivial (no setup) → filter/share trivial (URL params) → bulk/API moderate → pipeline/MCP technical. Never force a lower tier to learn an upper tier.
2. **Every view ends in an action.** Trust it (evidence + verification), take it (citation, permalink, CSV), fix it (propose correction / take the pen).
3. **Every claim is sourced, timestamped, and citable.** Never break a citation. `live` is an HTTP-response class, not content survival. Surname-match is a heuristic. Say so in the UI, not just docs.
4. **Same public record for everyone.** Parties/HQ get convenience, not privilege. Mirrors are resolution surfaces, not new truth (see `docs/personas.md` continuity principle).
5. **Homepage is a router, not a brochure.** Contract in `docs/personas.md` §Homepage contract stands: sourced exhibit + hero search + scale stats + data-encoded visual + persona doors + trust line. Every path terminates at a record.

## 3. Per-stakeholder: job, barrier, fix

### 3.1 General public — "what happened in my seat?"
- **Job:** check constituency, share one glanceable fact.
- **Barrier:** machine-first language (`p{id}.civicord.eth`, `gone` vs `redirected` overlap).
- **Fix:**
  - Constituency-first entry: postcode/seat search → `/constituencies/[slug]` → `n of m live` + halftone hex thumb.
  - Plain-English status blurbs + `last-checked` on every card.
  - Each seat page already has the campaign lens (party breakdown, worst-first watchlist, claim losses, one-line `curl` exit) — keep it, add one-line "what this means".

### 3.2 Journalists — sporadic, news-driven (`/journalists`)
- **Job:** tip line + citation they can stand behind.
- **Barrier:** change signals (`gone` / `repurposed_suspect` / `redirected` / `still_attested`) and `?change=` / `?sig=` filters are undiscoverable.
- **Fix:**
  - Surface 3 pre-filtered leads + worked examples on `/journalists` (already orienting — keep fresh).
  - `Copy filtered link` on every filtered archive view; `Copy citation` on every record (already shipped — audit visibility).
  - Future: RSS/email alert per patch ("tell me when a site in my seats flips").

### 3.3 Roster stewards — weekly (`/steward`)
- **Job:** "here's your week's work", not "here's our data model".
- **Barrier:** needs grouping by *action needed*, worst-first.
- **Fix (already building):** action-needed groups + per-group CSV export + deep links into the filtered archive. Next: assign / mark-fixed / nudge-candidate template.

### 3.4 Candidates & agents — episodic ("that's my page, it moved")
- **Job:** correct their own record fast.
- **Barrier:** fear of history rewrite; on-chain mechanism (ENSv2 Permissioned Resolver delegate writes) leaks into copy.
- **Fix:** sell outcome not mechanism — Google-Business-Profile style *take the pen*, chain invisible. Acceptance flow landed 2026-11-30 (`docs/claim-flow.md`): record shows queued/accepted/rejected in plain text, decisions are public log, `/review` states maintainer next steps. Next is distribution via Campaign Lab (see `docs/outreach.md`).

### 3.5 Campaigners — during a campaign (new §2b)
- **Job:** "what is the digital picture in this constituency?"
- **Fix (landed 2026-11-30):** campaign lens on all 650 seat pages — party-by-party response classes, unreachable/erroring/review-needed watchlist, biggest claim losses (`deleted_count`), one-line data exit. Copy stays party-neutral.

### 3.6 Researchers & archivists — quarterly (served)
- **Job:** longitudinal data with stable IDs + honest methodology.
- **Fix:** keep doing what works — stable Democracy Club person IDs forever, record pages + `?change=`/`?sig=` + bulk CSVs + CC-BY terms + methodology. No new surface.

### 3.7 Parties & campaign HQ — continuous (noted, not built)
- **Job:** monitor own candidates before opponents find dead ones.
- **Constraint:** neutrality framing ("auditable public record"). Any view = same data parties see + convenience only.

### 3.8 AI agents — every query (keep, don't build for yet)
- **Job:** natural language over change data.
- **Surface (live):** MCP (Streamable HTTP) + WebMCP tools + Graph subgraph + Bazantic gateway (`?constituency=` pay-per-seat unit, 100/200 mcents; humans browse free). Keep reachable (Agent view, the gateway's `/mcp`) without homepage-primary. Docs need 3 copy-paste queries: "which sites stopped responding after April 2025? which now redirect to unrelated businesses?"

## 4. Cross-cutting usability backlog

- [x] **Persona recipes (done 2026-11-30):** see `docs/persona-recipes.md` + all six homepage doors — each 3 steps ending in a link/CSV/citation.
- [ ] **Trust page:** source (Campaign Lab April 2025) → ingest → audit → Wayback extension; what `gone`/`redirected`/`live` mean; vantage caveat (`inconclusive_blocked`, residential re-check); limits. Reuse wording in MCP answers + footer.
- [x] **Empty/error states (done 2026-11-30):** no-result ledger has filter-clearing actions; gone verdicts link onward; save-on-device/review/404 empty states all point somewhere; noscript notes on JSON-hydrated ledger.
- [ ] **Mobile + print + a11y:** ledger already collapses to cards <640px; keep 4.5:1 text / 3:1 graphics, pattern+hue double-encoding, `prefers-reduced-motion`, print stylesheet (record must survive printing).
- [x] **Share targets (done 2026-11-30):** OG stipple deeds on every seat + per-record OG image (seat hex when the record has a seat).

## 5. How we measure "easier"

- Time-to-first-value: public understands seat <30s; journalist gets citable link <60s; steward exports week's CSV <2min; candidate proposes fix <2min.
- Citation integrity: zero broken record URLs; IDs stable forever.
- Continuity: monthly audit + quarterly re-crawl run at near-zero cost (static + CSVs). One audit is curiosity; twelve across two cycles is the moat.
- Exit use: every dead-end exit carries `data-exit` and is counted on-device (no third parties; Steward → “Records saved on this device” shows the tally). An exit that stays at 0 across testers is decoration — remove it or move it.

## 6. Suggested start order (lowest effort, highest leverage)

1. [x] Audit homepage against `personas.md` contract — passes 6/6 (2026-11-30). Fix: researcher door now points to `/browse` not `?change=repurposed_suspect` (`index.astro`).
2. [x] Visibility pass — `Copy citation` on records, `Copy filtered link` on `/browse`, `curl` seat JSON on seat pages all present and linked from `/journalists`.
3. [x] `/journalists` + `/steward` freshness check — both build-time from `stewardGroups()`/`statusCohorts()` so counts match ledger; 3 leads + worst-first groups + CSV/table copy all present.
4. [x] Trust link on record footers — added `/methodology` to `/candidates/[id]` + reply footers (same wording as MCP `NOT_PROOF_COPY`/`ONCHAIN_COPY` in `record-copy.ts`).
5. [x] Persona recipes in README/docs (not new code) — see `docs/persona-recipes.md` (public 30s, journalist 60s, steward 2min, candidate 2min, researcher bulk, campaigner). Fix: `ClaimRecord` decisions link now points to `/review#review-decisions` (was `#decisions`, no such anchor).

## 7. Product design review (2026-11-30)

Measured against the built site (5412 pages, ~60KB total JS, 76KB CSS, system fonts, zero raster images).

- [x] **Hex precision (done 2026-11-30):** `hexes.json` rounded to integer metres (sub-pixel at display scale) + `build-map.mjs` future-proofed; redundant per-hex `<title>` dropped from `HalftoneHexMap` (aria-label + hover tip already cover it — the title double-announced). Homepage 315→258KB.
- [x] **Browse weight (done 2026-11-30):** page-1 SSR (50 rows + noscript note) + new prerendered `/ledger.json` endpoint (421KB, 2,375 positional rows, party-deduped) hydrated client-side into the unchanged filter/paginate/highlight code; client row template parity-checked against server markup. Browse 2.8MB→656KB (rest is the shared map + slimmed constituency banner list).
- [x] **Steward weight (done 2026-12-14):** JSON-hydration + export-from-JSON together, as deferred. SSR carries the first 25 rows/group (no-JS + first paint); full positional tuples arrive from prerendered `/steward.json` (`src/lib/steward-rows.ts` owns the field order, `steward-rows.test.ts` pins it); CSV/copy exports read the cached JSON and refuse rather than export a truncated DOM on load failure. Steward HTML 2.95MB → 194KB (measured `dist`); hydration browser-verified (died 441, disappeared 752 rows; follow pressed-states re-synced after replace).
- [ ] **Map SVG diet (remaining):** per-hex `data-*` attributes + dot circles are the next ~400KB across `/`, `/uk`, `/browse` — needs shared-component surgery (lookup-driven tooltips), deferred.
- [x] **Search signposting (done 2026-11-30):** hint lines under both hero searches (exact names open the seat, rest filters the ledger); ledger placeholder typo fixed.
- [x] **Follow naming (done 2026-12-31):** public controls now say **Save on device** / **Saved on device**, with removal labelled **Remove**; the storage key and `/follow-index.json` keep their existing machine names for compatibility.
- [x] **Anatomy bars (verified working 2026-12-14):** backlog item was stale — the section carries `data-motion-evidence`, `EvidenceMotion` is mounted on `/`, and Chromium verification shows `motion-done` applied on scroll with bars animating to their `--w` widths (live row 58.5px of 214px mid-transition). No change needed.
- **Non-issues confirmed:** `follow-index.json` (813KB) only fetches when the browser holds saved records; viewport prefetch on; `prefers-reduced-motion` honored in 8 places; headings single-`h1`; no lazy-load debt (no `<img>`).

Related: `docs/personas.md`, `docs/plan.md`, `docs/claim-flow.md`, `docs/change-feed.md`, `docs/cadence.md`, `docs/outreach.md`.
